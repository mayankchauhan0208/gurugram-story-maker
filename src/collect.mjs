// Collects positive Gurugram real estate news using the exact same fetch and
// filter code as the Real-Estate-News pusher (checked out into ./engine).
// This NEVER posts anything to the PropertyMaster API.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isStoryWorthy } from "./positive.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const engineDir = path.resolve(root, process.env.ENGINE_DIR || "engine");
const settings = JSON.parse(await fs.readFile(path.join(root, "config/settings.json"), "utf8"));
const madePath = path.join(root, "state/made-stories.json");

// Safety: make sure the engine can never publish from this tool.
process.env.DRY_RUN = "true";
process.env.APP_API_URL = "";
process.env.APP_API_KEY = "";
process.env.APP_LIST_API_URL = "";
process.env.GITHUB_TOKEN = "";
process.env.ENABLE_EXPERIMENTAL_SOURCES ??= "true";
process.env.NEWS_STATE_DIR = path.join(root, "state/engine");

// The engine resolves its data/config files relative to its own folder.
process.chdir(engineDir);
const engine = await import(pathToFileURL(path.join(engineDir, "src/index.js")).href);

export async function readMade() {
  try {
    return JSON.parse(await fs.readFile(madePath, "utf8"));
  } catch {
    return { ids: [], titles: [] };
  }
}

// First 2-3 sentences of the article (about 300 characters max) for the story.
// The article's own opening lines, as whole sentences (2-3, up to ~300 chars).
// Picture captions/credits, bylines and site furniture are removed, and
// abbreviations like "Rs.", "sq. ft." or "Pvt. Ltd." never end a sentence.
const ABBR = /\b(rs|sq|ft|no|nos|dr|mr|mrs|ms|st|sr|jr|ltd|pvt|co|inc|govt|dept|sec|approx|est|vs|etc|mt|km|cr|lakh|bn|mn|u\.s|i\.e|e\.g)\.(?=\s*[a-z0-9(])/gi;
// Page furniture that must never appear in a subheading.
const FURNITURE = /font size|last updated|updated:|follow us|abcsmall|abcmedium|abclarge|\bsave\s*print\b|synopsis|read more|share this|listen to this|min read|et bureau|bureau\b|written by|edited by/i;
const CAPTION = /^(photo|image|picture|pic|representational|representative|file photo|credit|courtesy|source|graphic|video|watch|listen)\b/i;

function excerptOf(article, fallback = "") {
  let text = String(article.articleText || "")
    .replace(/\b(updated|published|last updated)\s*(on)?\s*:?\s*\d{1,2}\s+\w+\s+\d{4},?\s*\d{1,2}:\d{2}\s*(am|pm)?(\s*ist)?/gi, " ")
    .replace(/\b(subscribe|sign in|log in|follow us|also read|read more|advertisement|share this article)\b/gi, " ")
    // "Summary of this article" boxes and similar labels glued to text
    .replace(/\b(summary of this article|key highlights|key takeaways|story highlights|highlights)\s*:?\s*/gi, ". ")
    // a photo credit glued to its caption ("Photo: AI ImageAs projects reach ... bet.")
    // -> drop the credit AND the caption sentence that follows it
    .replace(/\b([Pp]hoto|PHOTO|[Ii]mage|IMAGE|[Pp]icture|[Pp]ic)\s*([Cc]redit)?\s*:\s*[^.]*?[a-z](?=[A-Z][a-z])[^.!?]*[.!?]/g, " ")
    .replace(/\s+/g, " ").trim();
  text = text.replace(ABBR, (m) => m.replace(/\.$/, "․"));
  text = text.replace(/(\d)\.(?=\d)/g, "$1\u2024"); // decimals like 18.4 never end a sentence
  const JUNK = /(updated on|published on|subscribe|copyright|all rights reserved|click here|whatsapp channel|google news|\bby\s+[A-Z][a-z]+\s+[A-Z][a-z]+\s*$|terms of (service|use)|privacy policy|cookie|do not sell|personal information|by continuing|opt out|you agree|consent|sign up|log ?in|download the app|newsletter|advertisement)/i;
  const sentences = (text.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [])
    .map((x) => x.trim().replace(/․/g, "."))
    .filter((x) => x.length > 25 && !JUNK.test(x) && !FURNITURE.test(x) && (x.match(/[a-z][A-Z][a-z]/g) || []).length < 2 && !CAPTION.test(x) && !/\b(photo|image|picture|pic)\s*(credit)?\s*:/i.test(x) && /[a-z]/.test(x) && !/[a-z][A-Z]{2,}/.test(x));
  // 2-3 whole sentences: aim for ~200+ characters, allow up to ~380 so a short
  // opening line can still take the (longer) sentence after it.
  const headline = String(article.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  let out = "";
  for (const sentence of sentences) {
    if (headline && sentence.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === headline) continue;
    const next = `${out} ${sentence}`.trim();
    if (out && next.length > 380) break;
    out = next;
    if (out.length >= 200) break;
  }
  return out.length >= 50 ? out : String(fallback || "").replace(CAPTION, "").trim();
}

// Publisher stock/share banners are not real news photos.
// e.g. Hindustan Times' "CITIES NEWS" banner: .../Cities_Image_Ai_Generated_2_version_....webp
const GENERIC_IMAGE = /favicon|\/logo|logo\.(png|jpe?g|svg|webp)|default|placeholder|fallback|generic|no[-_]?image|og[-_]?image|share[-_]?image|social[-_]?share|banner|\/static\/|ai[-_]?generated|cities[-_]?(image|news)|city[-_]?news|news[-_]?(image|logo|banner|thumb)|stock[-_]?(image|photo)|representative|file[-_]?photo[-_]?default/i;

function normTitle(title = "") {
  return title.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

// <meta ... content="..."> for a property/name; quote-aware, so an apostrophe
// inside the text ("Germany's") does not cut it short.
function metaContent(html, name) {
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*?content=(["'])([\\s\\S]*?)\\1`, "i"));
  const b = a || html.match(new RegExp(`<meta[^>]+content=(["'])([\\s\\S]*?)\\1[^>]*?(?:property|name)=["']${name}["']`, "i"));
  return decode((b || [])[2] || "");
}
const BLOCK_PAGE = /\b(access denied|just a moment|attention required|forbidden|page not found|not found|are you a robot|captcha|security check|error \d{3}|site can.t be reached)\b/i;
// distinctive words of a headline, lightly stemmed, amounts reduced to digits
const KEY_STOP = new Set("gurugram gurgaon gurugrams gurgaons haryana ncr delhi project projects news city new the for from as of with to in on at by a an and or how will gets get got its is are be after over under into up out via this that what why who says said report".split(" "));
function keyWords(t = "") {
  return normTitle(t).split(" ").map((w) => /\d/.test(w) ? w.replace(/\D+/g, "") : w)
    .filter((w) => w && w.length > 1 && !KEY_STOP.has(w))
    .map((w) => /^\d+$/.test(w) ? w : w.replace(/(ing|ed|es|s)$/, (m) => (w.length - m.length >= 4 ? "" : m)));
}

async function pool(items, size, worker) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }));
  return results;
}

function getSources() {
  if (process.env.SOURCE_URLS) return process.env.SOURCE_URLS.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  if ((process.env.SOURCE_MODE || settings.sourceMode) === "all") {
    return engine.getSourceUrls().filter(engine.isAllowedSource);
  }
  return settings.sources;
}

export async function collectStories() {
  const cityCode = settings.cityCode;
  const lookbackDays = Number(process.env.LOOKBACK_DAYS || settings.lookbackDays);
  const maxStories = Number(process.env.MAX_STORIES || settings.maxStoriesPerRun);
  const minScore = Number(settings.minPositiveScore);
  const range = { from: new Date(Date.now() - lookbackDays * 864e5), to: new Date() };
  const made = await readMade();
  // RESEND=true (manual runs only) re-makes stories that were already sent.
  const resend = process.env.RESEND === "true";
  const madeIds = new Set(resend ? [] : made.ids);
  const madeTitles = new Set(resend ? [] : made.titles);
  const sources = getSources();

  if (process.env.TEST_ARTICLES_FILE) {
    const testArticles = JSON.parse(await fs.readFile(process.env.TEST_ARTICLES_FILE, "utf8"));
    return filterArticles(testArticles.map((a) => engine.applyCityCode(engine.cleanArticleFields(a))), { cityCode, range, maxStories, minScore, madeIds, madeTitles, made });
  }

  console.log(`Fetching ${sources.length} sources for ${cityCode} (last ${lookbackDays} days)...`);
  const startedAt = Date.now();
  const fetched = await pool(sources, Number(settings.sourceConcurrency) || 6, async (url) => {
    try {
      const result = await engine.fetchSourceWithRecovery(url, {});
      const articles = Array.isArray(result) ? result : result?.articles || [];
      console.log(`  ok  ${articles.length.toString().padStart(3)}  ${url}`);
      return articles;
    } catch (error) {
      console.log(`  ERR      ${url}: ${String(error.message).slice(0, 120)}`);
      return [];
    }
  });

  console.log(`Fetched all sources in ${Math.round((Date.now() - startedAt) / 1000)}s.`);
  const all = fetched.flat();
  await rescueUnreadArticles(all, { cityCode, range });
  return filterArticles(all, { cityCode, range, maxStories, minScore, madeIds, madeTitles, made });
}

// The engine rejects any article whose page it could not read (under 200
// characters of text), whatever the news is. Some sites (e.g. Times of India)
// send almost nothing readable to GitHub's servers. For Gurugram articles that
// failed ONLY to load, read the page again (TOI: its AMP version) and hand the
// text back to the engine, which then applies its normal filters to it.
function altUrls(url) {
  const out = [];
  const toi = url.match(/^(https?:\/\/(?:www\.)?timesofindia\.indiatimes\.com\/.*)\/articleshow\/(\d+)\.cms/i);
  if (toi) {
    const amp = `${toi[1]}/amp_articleshow/${toi[2]}.cms`;
    out.push(amp);
    // Google's AMP cache keeps a copy of every TOI AMP page
    out.push(`https://timesofindia-indiatimes-com.cdn.ampproject.org/c/s/${amp.replace(/^https?:\/\//, "")}`);
  }
  out.push(url);
  return out;
}

function readableText(html) {
  const cleaned = html
    .replace(/<(script|style|noscript|figure|figcaption|aside|nav|header|footer|form|button|svg|iframe|amp-sidebar|amp-ad)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const CONSENT = /terms of (service|use)|privacy policy|cookie|do not sell|personal information|by continuing|opt out|you agree|consent/i;
  const paras = [...cleaned.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => decode(m[1])).filter((t) => t.length >= 40 && !CONSENT.test(t));
  let text = paras.join(" ");
  if (text.length < 200) {
    const block = cleaned.match(/<(article|main)\b[\s\S]*?<\/\1>/i);
    text = decode(block ? block[0] : "");
  }
  return text.replace(/\s+/g, " ").trim();
}

async function rescueUnreadArticles(articles, { cityCode, range }) {
  const targets = [];
  for (const article of articles) {
    if (targets.length >= 30) break;
    const unread = engine.expandCityArticles(article).some((c) => c.cityCode === cityCode &&
      engine.isWithinBackfillDateRange(c, range) &&
      engine.getRejectionReasons(c, new Set()).some((r) => /EXTRACTION_FAILED|FULL_ARTICLE_UNAVAILABLE/.test(r)));
    if (unread && /^https?:/.test(article.newsLink || "")) targets.push(article);
  }
  if (!targets.length) return;
  let rescued = 0;
  await pool(targets, 3, async (article) => {
    for (const url of altUrls(article.newsLink).flatMap((u) => [u, u])) { // each address tried twice
      try {
        const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8", "accept-language": "en-IN,en;q=0.9" } });
        if (!res.ok) continue;
        const text = readableText(await res.text());
        if (text.length >= 200) {
          article.articleText = `${article.title}. ${text}`.slice(0, 12000);
          article.fullArticleRead = true;
          article.articleReadAttempted = true;
          article.articleReadError = "";
          rescued += 1;
          console.log(`  re-read OK (${url.includes("ampproject") ? "AMP cache" : url.includes("amp_articleshow") ? "AMP page" : "article page"}): ${String(article.title).slice(0, 80)}`);
          return;
        }
      } catch {
        // try again / next address
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    console.log(`  re-read failed: ${String(article.title).slice(0, 80)} (${article.newsLink.slice(0, 100)})`);
  });
  console.log(`Re-read ${rescued}/${targets.length} Gurugram article(s) the engine could not load.`);
}

function filterArticles(articles, { cityCode, range, maxStories, minScore, madeIds, madeTitles, made }) {
  const report = { fetched: 0, city: 0, inDate: 0, engineRejected: 0, notPositive: 0, alreadyMade: 0, kept: 0, rejected: [], audit: [] };
  const seen = new Set();
  const stories = [];

  for (const article of articles) {
    report.fetched += 1;
    for (const cityArticle of engine.expandCityArticles(article)) {
      if (cityArticle.cityCode !== cityCode) continue;
      report.city += 1;
      const inDate = engine.isWithinBackfillDateRange(cityArticle, range);
      // Audit row for every Gurugram article (written to output/gurugram-audit.json)
      let auditReasons = [];
      try { auditReasons = engine.getRejectionReasons(cityArticle, new Set()); } catch { auditReasons = ["(could not evaluate)"]; }
      report.audit.push({
        title: String(cityArticle.title || "").slice(0, 160),
        link: String(cityArticle.newsLink || cityArticle.link || "").slice(0, 300),
        source: String(cityArticle.sourceName || cityArticle.source || cityArticle.sourceUrl || "").slice(0, 120),
        publishedAt: cityArticle.publishedAt || cityArticle.pubDate || null,
        dateMethod: cityArticle.publicationDateExtractionMethod || "",
        inDate,
        reasons: auditReasons.slice(0, 6)
      });
      if (!inDate) continue;
      report.inDate += 1;

      const ids = engine.articleDedupeIds(cityArticle);
      const title = normTitle(cityArticle.title);
      if (seen.has(title) || ids.some((id) => seen.has(id))) continue;
      seen.add(title);
      ids.forEach((id) => seen.add(id));

      if (madeTitles.has(title) || ids.some((id) => madeIds.has(id))) {
        report.alreadyMade += 1;
        continue;
      }

      // Same filters as the live news pusher (an empty sent set, so news that
      // was already posted to the app can still become a story).
      const reasons = engine.getRejectionReasons(cityArticle, new Set());
      // Story mode: your news app rejects some good civic/infrastructure news
      // as "not a project event". For stories, such articles are allowed when
      // the ONLY reasons are of that kind (never negative/crime/court/spam or
      // missing-article reasons) AND they score strongly positive below.
      const SOFT = /^(filter 4: not positive target|filter 9: no specific project|filter 10: civic\/planning item|filter 1: spam\/menu page)/;
      const softOnly = settings.allowStrongCivicNews !== false && reasons.length > 0 &&
        reasons.every((r) => SOFT.test(r)) && !reasons.some((r) => /filter 3|negative|adverse|review:/.test(r));
      const softPositive = softOnly && isStoryWorthy(engine.toApiPayload(cityArticle), Math.max(3, minScore)).ok;
      if (reasons.length && !softPositive) {
        report.engineRejected += 1;
        const readError = reasons.some((r) => /EXTRACTION_FAILED/.test(r)) && cityArticle.articleReadError
          ? [`read error: ${String(cityArticle.articleReadError.message || cityArticle.articleReadError).slice(0, 140)} (${String(cityArticle.newsLink || cityArticle.link || cityArticle.url || "").slice(0, 120)})`] : [];
        report.rejected.push({ title: cityArticle.title, reasons: [...readError, ...reasons] });
        continue;
      }

      const payload = engine.toApiPayload(cityArticle);
      const positivity = isStoryWorthy(payload, minScore);
      if (!positivity.ok) {
        report.notPositive += 1;
        report.rejected.push({ title: payload.title, reasons: [`not positive enough (score ${positivity.score}, bad words: ${positivity.badHits.join(", ") || "none"})`] });
        continue;
      }

      report.kept += 1;
      stories.push({
        ids,
        // Full headline (the app payload shortens long titles).
        title: String(cityArticle.title || payload.title).replace(/\s+/g, " ").trim(),
        description: payload.description,
        excerpt: excerptOf(cityArticle, payload.description),
        source: payload.postedBy,
        link: payload.newsLink,
        // Real article photo only (not the publisher-logo fallback the engine uses).
        image: payload.thumbnailImage && payload.thumbnailImage !== payload.postedByLogo &&
          !GENERIC_IMAGE.test(payload.thumbnailImage) ? payload.thumbnailImage : "",
        date: payload.createdAt,
        label: positivity.label,
        score: positivity.score
      });
    }
  }

  // An image URL shared by several articles, or already used in an earlier
  // story, is the publisher's generic picture: make those stories photo-free.
  // Count DIFFERENT articles per image: the same article arriving through two
  // feeds (e.g. two ET feeds) must not make its own photo look "shared".
  const imageArticles = new Map();
  for (const article of articles) {
    const url = article.thumbnailImage;
    if (!url) continue;
    if (!imageArticles.has(url)) imageArticles.set(url, new Set());
    imageArticles.get(url).add(normTitle(article.title));
  }
  const imageCount = new Map([...imageArticles].map(([url, titles]) => [url, titles.size]));
  const usedImages = new Set(process.env.RESEND === "true" ? [] : made.images || []);
  for (const story of stories) {
    if (story.image && ((imageCount.get(story.image) || 0) > 1 || usedImages.has(story.image))) story.image = "";
  }

  stories.sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)));
  // Stories without a usable engine photo are kept for now: their article page
  // is read next and its own main photo is used. Only stories that still have
  // no real photo after that are dropped (see finalizeStories).
  return { stories: stories.slice(0, maxStories * 3), report, made, maxStories };
}

// Long headlines arrive shortened ("…"); read the full one from the article page.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

function decode(text = "") {
  return String(text)
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&hellip;/g, "…").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}

// The article's opening paragraphs, read from the article page itself:
// only <p> text from the story body, never picture captions, bylines,
// "also read" links or related-story boxes.
function openingParagraphs(html) {
  const cleaned = html
    .replace(/<(script|style|noscript|figure|figcaption|aside|nav|header|footer|form|button|svg|iframe|table)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const SKIP = /^(also read|read more|read also|subscribe|follow us|click here|download|watch|listen|photo|image|picture|representational|file photo|credit|courtesy|source:|disclaimer|copyright|published|updated|written by|by [A-Z][a-z]+ [A-Z][a-z]+$)/i;
  // Picture captions often sit in ordinary <p> tags: skip any paragraph marked
  // as a caption/credit/byline, or carrying a "Photo: ..." style credit.
  const CREDIT = /\b(photo|image|picture|pic|graphic|visual)s?\s*(credit|courtesy)?\s*:|\(photo|\bphoto credit\b|\bfile photo\b|\brepresentational (image|photo|picture)\b|terms of (service|use)|privacy policy|cookie|do not sell|by continuing|you agree/i;
  const read = (body) => {
    const paras = [];
    for (const m of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)) {
      if (/caption|credit|byline|author|dateline|subtitle|summary|standfirst|tag/i.test(m[1])) continue;
      // "Summary"/"Highlights" bullets are list items, not the article's lines
      if (/<li\b[^>]*>\s*$/i.test(body.slice(Math.max(0, m.index - 200), m.index))) continue;
      const text = decode(m[2]);
      if (text.length < 60 || SKIP.test(text) || CREDIT.test(text) || !/[a-z]{3}/.test(text) || !/[.!?]["')]?$/.test(text)) continue;
      paras.push(text);
      if (paras.join(" ").length > 900) break;
    }
    return paras.join(" ");
  };
  // Prefer the <article> block, but many sites keep the story text outside it.
  const article = cleaned.match(/<article\b[\s\S]*<\/article>/i);
  const fromArticle = article ? read(article[0]) : "";
  return fromArticle.length >= 120 ? fromArticle : read(cleaned);
}

// Reads each story's article page once: restores a shortened headline and
// takes the subheading from the article's own opening lines.
export async function restoreFullTitles(stories) {
  for (const story of stories) {
    if (!/^https?:/.test(story.link || "")) continue;
    try {
      const res = await fetch(story.link, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": UA, "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "accept-language": "en-IN,en;q=0.9", "upgrade-insecure-requests": "1" } });
      const html = (await res.text()).slice(0, 800000);
      if (res.ok) story.pageRead = true;
      if (story.fromApp && res.ok) {
        const metaOf = (name) => metaContent(html, name);
        const full = (metaOf("og:title") || decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "")).replace(/<[^>]+>/g, "").replace(/\s+[|\-–]\s+[^|\-–]{2,40}$/, "").trim();
        // only take the page's headline when it is really this story's headline
        // (not a blocked page's "Access Denied", not a cut-off one)
        const oldKeys = keyWords(story.title), newKeys = new Set(keyWords(full));
        const shared = oldKeys.filter((w) => newKeys.has(w)).length;
        if (full && !BLOCK_PAGE.test(full) && full.length >= story.title.length * 0.6 && shared >= Math.ceil(oldKeys.length * 0.5)) story.title = full;
        else if (full && full !== story.title) console.log(`  kept the search headline (page headline "${full.slice(0, 50)}" looks wrong): ${story.title.slice(0, 60)}`);
        if (BLOCK_PAGE.test(full)) story.blockedPage = true;
        story.source = metaOf("og:site_name") || new URL(story.link).hostname.replace(/^www\./, "");
        const published = metaOf("article:published_time");
        if (published && !Number.isNaN(new Date(published).getTime())) story.date = published;
      }
      if (/(…|\.\.\.)$/.test(story.title)) {
        const pick = (re) => (html.match(re) || [])[1];
        const raw = metaContent(html, "og:title") || pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || "";
        const full = decode(raw).replace(/\s+[|\-–]\s+[^|\-–]{2,40}$/, "").trim();
        const stem = story.title.replace(/(…|\.\.\.)$/, "").trim().toLowerCase().slice(0, 40);
        if (full.length > story.title.length - 2 && full.toLowerCase().startsWith(stem)) story.title = full;
      }
      // The article's own main photo (what the publisher sets for this story),
      // not a picture from a related-story box further down the page.
      if (res.ok) {
        const own = (metaContent(html, "og:image") || metaContent(html, "twitter:image")).replace(/&amp;/g, "&");
        // publisher's placeholder (e.g. HT "Cities News" banner): the story has no real photo,
        // and the search feed's thumbnail of it is that same placeholder
        if (/^https?:\/\//.test(own) && GENERIC_IMAGE.test(own)) story.genericPhoto = true;
        if (/^https?:\/\//.test(own) && !GENERIC_IMAGE.test(own)) {
          if (own !== story.image) console.log(`Photo for "${story.title.slice(0, 50)}": article's own photo`);
          story.image = own;
        }
      }
      let lede = res.ok ? excerptOf({ articleText: openingParagraphs(html), title: story.title }, "") : "";
      if (!lede) {
        for (const alt of altUrls(story.link).filter((u) => u !== story.link)) {
          try {
            const r2 = await fetch(alt, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": UA, "accept-language": "en-IN,en;q=0.9" } });
            if (r2.ok) lede = excerptOf({ articleText: openingParagraphs(await r2.text()), title: story.title }, "");
          } catch { /* keep trying */ }
          if (lede) break;
        }
      }
      if (!lede && res.ok) {
        // The publisher's own one-line summary (description tag) - clean text,
        // used when the page has no readable paragraphs (e.g. ET).
        const metaOf = (name) => metaContent(html, name);
        const summary = metaOf("og:description") || metaOf("description") || metaOf("twitter:description");
        if (summary.length >= 60 && !FURNITURE.test(summary) && normTitle(summary) !== normTitle(story.title)) {
          lede = summary.replace(/\s+/g, " ").trim();
          console.log(`  subheading from the publisher's summary: ${story.title.slice(0, 60)}`);
        }
      }
      if (!lede && (story.searchDescription || "").length >= 60) {
        lede = story.searchDescription;
        console.log(`  subheading from the search feed's summary: ${story.title.slice(0, 60)}`);
      }
      if (lede) story.excerpt = lede;
      else if (story.excerpt && (FURNITURE.test(story.excerpt) || (story.excerpt.match(/[a-z][A-Z][a-z]/g) || []).length >= 2)) {
        // engine text is page furniture: better no subheading than a wrong one
        story.excerpt = "";
      }
      console.log(`Subheading for "${story.title.slice(0, 50)}": ${lede ? "article page" : `engine text (page ${res.status})`}`);
    } catch {
      // keep the engine's headline and lines
    }
  }
  return stories;
}

export async function markMade(made, stories) {
  const ids = [...made.ids, ...stories.flatMap((s) => s.ids)].slice(-5000);
  const titles = [...made.titles, ...stories.map((s) => normTitle(s.title))].slice(-2000);
  const images = [...(made.images || []), ...stories.map((s) => s.image).filter(Boolean)].slice(-2000);
  const links = [...(made.links || []), ...stories.map((s) => s.link).filter(Boolean)].slice(-2000);
  await fs.mkdir(path.dirname(madePath), { recursive: true });
  await fs.writeFile(madePath, JSON.stringify({ updatedAt: new Date().toISOString(), ids, titles, images, links }, null, 2));
}

// Safety net: every Gurugram story your Real-Estate-News app has PUBLISHED
// recently (its own filters and city tagging) also becomes a candidate here,
// so this tool never misses something the app accepted.
export async function appPublishedStories(existing, lookbackDays) {
  const file = path.join(engineDir, ".state", "publication-claims.json");
  let claims = [];
  try { claims = JSON.parse(await fs.readFile(file, "utf8")).claims || []; } catch { return []; }
  const made = process.env.RESEND === "true" ? { ids: [], titles: [] } : await readMade();
  const madeTitles = new Set(made.titles);
  const madeLinks = new Set((made.links || []).map((u) => u.replace(/^https?:\/\/(www\.)?/, "")));
  const known = new Set(existing.flatMap((st) => [normTitle(st.title), String(st.link || "").replace(/^https?:\/\/(www\.)?/, "")]));
  const since = Date.now() - Number(lookbackDays || 1) * 864e5;
  const out = [];
  for (const claim of claims) {
    if (claim.status !== "PUBLISHED" || new Date(claim.claimedAt || 0).getTime() < since) continue;
    const keys = claim.identityKeys || [];
    const tc = keys.find((k) => k.startsWith("title-city:"));
    const url = (keys.find((k) => k.startsWith("url:")) || "").slice(4);
    if (!tc || !url) continue;
    const [title, city] = tc.slice(11).split("|");
    if (city !== settings.cityCode) continue;
    const bare = url.replace(/^https?:\/\/(www\.)?/, "");
    const t = normTitle(title);
    if (known.has(t) || known.has(bare) || madeTitles.has(t) || madeLinks.has(bare)) continue;
    known.add(t); known.add(bare);
    out.push({ title, link: url.startsWith("http") ? url : `https://${url}`, fromApp: true, date: claim.claimedAt, ids: [`app:${bare}`], score: 0, label: "GROWTH" });
  }
  if (out.length) console.log(`Your news app published ${out.length} Gurugram stor${out.length === 1 ? "y" : "ies"} this tool had not made yet; checking them.`);
  return out;
}

// After the article pages are read: positive check for app stories, then keep
// only stories that have a real photo, up to the per-run limit.
// Same news from two outlets ("Elevate Homes launches Rs 50 billion project"
// / "Elevate Homes to invest Rs 1,000 crore in Gurugram project") = one story.
const STOP = new Set("a an the in on at of to for and or with as by from is are be its this that new rs crore lakh gurugram gurgaon project projects".split(" "));
const words = (t) => normTitle(t).split(" ").filter((w) => w.length > 1 && !STOP.has(w));
function sameNews(a, b) {
  // different sectors = different news
  const sectorA = (normTitle(a).match(/sector (\d+)/) || [])[1], sectorB = (normTitle(b).match(/sector (\d+)/) || [])[1];
  if (sectorA && sectorB && sectorA !== sectorB) return false;
  const A = words(a), B = words(b);
  if (A.length < 2 || B.length < 2) return false;
  const lead = A.slice(0, 2).join(" ") === B.slice(0, 2).join(" ");
  const setB = new Set(B);
  const inter = A.filter((w) => setB.has(w)).length;
  const jaccard = inter / new Set([...A, ...B]).size;
  if (jaccard >= 0.6 || (lead && jaccard >= 0.25)) return true;
  // same event told with different words ("€200 million loan secured for Gurugram metro"
  // vs "India, Germany's KfW sign €200mn loan for Gurugram Metro")
  const KA = [...new Set(keyWords(a))], KB = new Set(keyWords(b));
  if (KA.length < 2 || KB.size < 2) return false;
  const shared = KA.filter((w) => KB.has(w)).length;
  return shared >= 3 && shared / Math.min(KA.length, KB.size) >= 0.5;
}

export function finalizeStories(stories, maxStories, made = { titles: [] }) {
  const kept = [];
  const recentMade = (process.env.RESEND === "true" ? [] : made.titles || []).slice(-150);
  for (const story of stories) {
    if (kept.some((k) => sameNews(k.title, story.title))) { console.log(`  skipped (same news as another story): ${story.title.slice(0, 80)}`); continue; }
    if (recentMade.some((t) => sameNews(t, story.title))) { console.log(`  skipped (same news already sent): ${story.title.slice(0, 80)}`); continue; }
    if (story.fromApp && !story.pageRead && story.origin === "search" && story.searchImage && (story.searchDescription || "").length >= 60) {
      // article page blocked (e.g. TOI): use the search feed's own photo and summary
      story.image = story.image || story.searchImage;
      story.excerpt = story.excerpt || story.searchDescription;
      story.pageRead = true;
      console.log(`  using the search feed's photo and summary (page not readable): ${story.title.slice(0, 70)}`);
    }
    if (story.blockedPage || BLOCK_PAGE.test(story.title)) { console.log(`  skipped (publisher blocked the page): ${story.title.slice(0, 80)}`); continue; }
    if (/[\u0900-\u097F]/.test(story.title)) { console.log(`  skipped (not in English): ${story.title.slice(0, 80)}`); continue; }
    if (story.fromApp) {
      if (!story.pageRead) { console.log(`  skipped (article page not readable): ${story.title.slice(0, 80)}`); continue; }
      const p = isStoryWorthy({ title: story.title, description: story.excerpt || "" }, Number(settings.minPositiveScore));
      if (!p.ok) { console.log(`  skipped (not positive): ${story.title.slice(0, 80)}`); continue; }
      story.label = p.label; story.score = p.score;
    }
    if (!story.image && story.searchImage && !story.genericPhoto) {
      // article page had no usable photo: use the search feed's photo of this story
      story.image = story.searchImage;
      console.log(`  using the search feed's photo: ${story.title.slice(0, 70)}`);
    }
    if (settings.requireImage && !story.image) { console.log(`  skipped (no real news photo): ${story.title.slice(0, 80)}`); continue; }
    // a story goes out complete: headline + the article's opening lines
    if ((story.excerpt || "").trim().length < 60) { console.log(`  skipped (no opening lines from the article): ${story.title.slice(0, 80)}`); continue; }
    kept.push(story);
  }
  return kept.slice(0, maxStories || Number(settings.maxStoriesPerRun) || 6);
}
