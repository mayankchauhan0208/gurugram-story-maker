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

async function readMade() {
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
  const JUNK = /(updated on|published on|subscribe|copyright|all rights reserved|click here|whatsapp channel|google news|\bby\s+[A-Z][a-z]+\s+[A-Z][a-z]+\s*$)/i;
  const sentences = (text.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [])
    .map((x) => x.trim().replace(/․/g, "."))
    .filter((x) => x.length > 25 && !JUNK.test(x) && !CAPTION.test(x) && !/\b(photo|image|picture|pic)\s*(credit)?\s*:/i.test(x) && /[a-z]/.test(x) && !/[a-z][A-Z]{2,}/.test(x));
  // 2-3 whole sentences: aim for ~200+ characters, allow up to ~380 so a short
  // opening line can still take the (longer) sentence after it.
  let out = "";
  for (const sentence of sentences) {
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
  return filterArticles(fetched.flat(), { cityCode, range, maxStories, minScore, madeIds, madeTitles, made });
}

function filterArticles(articles, { cityCode, range, maxStories, minScore, madeIds, madeTitles, made }) {
  const report = { fetched: 0, city: 0, inDate: 0, engineRejected: 0, notPositive: 0, alreadyMade: 0, kept: 0, rejected: [] };
  const seen = new Set();
  const stories = [];

  for (const article of articles) {
    report.fetched += 1;
    for (const cityArticle of engine.expandCityArticles(article)) {
      if (cityArticle.cityCode !== cityCode) continue;
      report.city += 1;
      if (!engine.isWithinBackfillDateRange(cityArticle, range)) continue;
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
        report.rejected.push({ title: cityArticle.title, reasons });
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
  const imageCount = new Map();
  for (const article of articles) {
    const url = article.thumbnailImage;
    if (url) imageCount.set(url, (imageCount.get(url) || 0) + 1);
  }
  const usedImages = new Set(process.env.RESEND === "true" ? [] : made.images || []);
  for (const story of stories) {
    if (story.image && ((imageCount.get(story.image) || 0) > 1 || usedImages.has(story.image))) story.image = "";
  }

  stories.sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)));
  if (settings.requireImage) {
    for (const story of stories.filter((st) => !st.image)) {
      report.kept -= 1;
      report.rejected.push({ title: story.title, reasons: ["no real news photo (only a publisher banner or none)"] });
    }
    return { stories: stories.filter((st) => st.image).slice(0, maxStories), report, made };
  }
  return { stories: stories.slice(0, maxStories), report, made };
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
  const CREDIT = /\b(photo|image|picture|pic|graphic|visual)s?\s*(credit|courtesy)?\s*:|\(photo|\bphoto credit\b|\bfile photo\b|\brepresentational (image|photo|picture)\b/i;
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
      if (/(…|\.\.\.)$/.test(story.title)) {
        const pick = (re) => (html.match(re) || [])[1];
        const raw = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
          pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
          pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || "";
        const full = decode(raw).replace(/\s+[|\-–]\s+[^|\-–]{2,40}$/, "").trim();
        const stem = story.title.replace(/(…|\.\.\.)$/, "").trim().toLowerCase().slice(0, 40);
        if (full.length > story.title.length - 2 && full.toLowerCase().startsWith(stem)) story.title = full;
      }
      // The article's own main photo (what the publisher sets for this story),
      // not a picture from a related-story box further down the page.
      if (res.ok) {
        const meta = (name) => (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`, "i")) ||
          html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${name}["']`, "i")) || [])[1];
        const own = decode(meta("og:image") || meta("twitter:image") || "").replace(/&amp;/g, "&");
        if (/^https?:\/\//.test(own) && !GENERIC_IMAGE.test(own)) {
          if (own !== story.image) console.log(`Photo for "${story.title.slice(0, 50)}": article's own photo`);
          story.image = own;
        }
      }
      const lede = res.ok ? excerptOf({ articleText: openingParagraphs(html) }, "") : "";
      if (lede) story.excerpt = lede;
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
  await fs.mkdir(path.dirname(madePath), { recursive: true });
  await fs.writeFile(madePath, JSON.stringify({ updatedAt: new Date().toISOString(), ids, titles, images }, null, 2));
}
