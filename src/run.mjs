// Entry point: collect positive Gurugram news -> render story images + captions.
import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0, 16).replace(/[: ]/g, "-");
const outDir = path.join(root, "output", stamp);

// The engine can leave only unref'ed timers while a fetch settles; keep the process alive.
const keepAlive = setInterval(() => {}, 1000);

let stories;
let report = null;
let made = null;
let collector = null;

if (process.env.SAMPLE === "true") {
  stories = JSON.parse(await fs.readFile(path.join(root, "config/sample-stories.json"), "utf8"));
} else if (process.env.REMAKE_SLUGS) {
  // Re-make stories already on the website (new design), keep their page
  // address, replace them on the website and send them again.
  collector = await import("./collect.mjs");
  const { cleanFeedSummary } = await import("./search.mjs");
  const want = process.env.REMAKE_SLUGS.split(/[\s,]+/).filter(Boolean);
  const news = JSON.parse(await fs.readFile(path.join(root, "docs/news.json"), "utf8"));
  stories = want.map((slug) => news.find((x) => x.slug === slug)).filter(Boolean).map((x) => ({
    fixedId: x.slug, title: x.title, link: x.link, source: x.source, date: x.date, label: x.label,
    // search-feed thumbnails: ask for the original size, not a padded 1280x720 box
    image: /bing\.(com|net)\/th/i.test(x.photo || "") ? x.photo.replace(/&(w|h|c)=\d+/g, "").replace(/^http:/, "https:") : (x.photo || ""), fromApp: false,
    excerpt: /(…|\.\.\.?)\s*$/.test(x.excerpt || "") || /\.\./.test(x.excerpt || "") ? cleanFeedSummary(x.excerpt, x.title) : (x.excerpt || "")
  }));
  console.log(`Re-making ${stories.length} of ${want.length} stories: ${stories.map((s) => s.fixedId).join(", ")}`);
  const keep = stories.map((s) => ({ title: s.title, source: s.source, date: s.date, excerpt: s.excerpt, image: s.image }));
  await collector.restoreFullTitles(stories);
  stories.forEach((s, i) => {
    s.title = keep[i].title; s.date = keep[i].date; s.source = s.source || keep[i].source;
    if (!s.excerpt) s.excerpt = keep[i].excerpt;
    if (!s.image) s.image = keep[i].image;
    console.log(`  ${s.fixedId} | photo ${String(s.image).slice(0, 90)} | ${String(s.excerpt).slice(0, 90)}`);
  });
  made = await collector.readMade();
} else {
  collector = await import("./collect.mjs");
  let maxStories;
  ({ stories, report, made, maxStories } = await collector.collectStories());
  try {
    await fs.mkdir(path.join(root, "output"), { recursive: true });
    await fs.writeFile(path.join(root, "output", "gurugram-audit.json"), JSON.stringify({ at: new Date().toISOString(), range: process.env.LOOKBACK_DAYS || "1", audit: report.audit || [] }, null, 1));
  } catch (e) { console.log(`audit file not written: ${e.message}`); }
  try {
    const audit = report.audit || [];
    const undated = audit.filter((a) => !a.publishedAt).length;
    const old = audit.filter((a) => a.publishedAt && !a.inDate).length;
    console.log(`\nGURUGRAM AUDIT: ${audit.length} Gurugram articles | in window ${audit.filter((a) => a.inDate).length} | older ${old} | no date ${undated}`);
    const bySource = {};
    for (const a of audit) { const k = (a.link.match(/^https?:\/\/(?:www\.)?([^/]+)/) || [])[1] || a.source || "?"; bySource[k] = (bySource[k] || 0) + 1; }
    console.log(`  by site: ${Object.entries(bySource).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    const newest = [...audit].filter((a) => a.publishedAt).sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0, 25);
    for (const a of newest) console.log(`  ${String(a.publishedAt).slice(0, 16)} ${a.inDate ? "IN " : "old"} ${a.title.slice(0, 80)} | ${(a.reasons[0] || "passes filters").slice(0, 60)}`);
    for (const a of audit.filter((x) => !x.publishedAt).slice(0, 10)) console.log(`  NO DATE ${a.title.slice(0, 80)} (${a.link.slice(0, 70)})`);
  } catch (e) { console.log(`audit summary failed: ${e.message}`); }
  stories = [...stories, ...(await collector.appPublishedStories(stories, process.env.LOOKBACK_DAYS))];
  // This tool's own Gurugram news search (independent of the engine)
  try {
    const { searchGurugramNews } = await import("./search.mjs");
    const madeState = made || { titles: [], links: [] };
    const norm = (t = "") => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    stories = [...stories, ...(await searchGurugramNews({
      lookbackDays: process.env.LOOKBACK_DAYS || 1,
      existing: stories,
      madeTitles: new Set(process.env.RESEND === "true" ? [] : (madeState.titles || []).map(norm)),
      madeLinks: new Set(process.env.RESEND === "true" ? [] : (madeState.links || []).map((u) => u.replace(/^https?:\/\/(www\.)?/, "")))
    }))];
  } catch (e) {
    console.log(`Own Gurugram search failed: ${e.message}`);
  }
  await collector.restoreFullTitles(stories);
  stories = collector.finalizeStories(stories, maxStories, made || undefined);
}

process.chdir(root);
const { renderStories } = await import("./render.mjs");
const { storyPageUrl, storyShareUrl, publishStories } = await import("./site.mjs");
const settings = JSON.parse(await fs.readFile(path.join(root, "config/settings.json"), "utf8"));
if (settings.siteUrl && settings.qrOnStory !== false) {
  for (const s of stories) { s.pageUrl = storyPageUrl(settings.siteUrl, s); s.shareUrl = storyShareUrl(settings.siteUrl, s); s.homeUrl = `${settings.siteUrl.replace(/\/$/, "")}/`; }
}

if (report) {
  console.log(`\nFetched ${report.fetched} | Gurugram ${report.city} | in date ${report.inDate} | already made ${report.alreadyMade} | rejected by news filters ${report.engineRejected} | not positive ${report.notPositive} | kept ${report.kept}`);
}

if (report?.rejected?.length) {
  console.log("\nWhy recent Gurugram articles were skipped:");
  for (const r of report.rejected.slice(0, 40)) console.log(`  - ${String(r.title).slice(0, 90)}\n      ${r.reasons.slice(0, 4).join(" | ")}`);
}

if (!stories.length) {
  console.log("No new positive Gurugram stories this run.");
} else {
  const rendered = await renderStories(stories, outDir);
  const files = rendered.files;
  stories = rendered.stories; // only stories that were actually made (e.g. had a real photo)
  console.log(`\nMade ${files.length} stories in ${path.relative(root, outDir)}:`);
  for (const s of stories) console.log(`  [${s.label}] ${s.title}`);
  const { sendStories, telegramEnabled } = await import("./telegram.mjs");
  const brand = JSON.parse(await fs.readFile(path.join(root, "config/brand.json"), "utf8"));
  const { emailStories, emailEnabled } = await import("./email.mjs");
  if (!stories.length) console.log("No story had a usable news photo, so nothing was sent.");
  if (settings.siteUrl && process.env.SAMPLE !== "true") await publishStories(stories, files, brand, settings.siteUrl);
  const sent = stories.length ? await sendStories(stories, files, brand) : 0;
  // Captions with share links are sent by src/send-captions.mjs once the website is live.
  if (false && sent && stories.some((st) => st.shareUrl)) { // separate caption message turned off: one message per story
    const { captionText } = await import("./telegram.mjs");
    const pending = stories.filter((st) => st.shareUrl).map((st) => ({ shareUrl: st.shareUrl, text: captionText(st, brand) }));
    await fs.mkdir(path.join(root, "output"), { recursive: true });
    await fs.writeFile(path.join(root, "output/pending-captions.json"), JSON.stringify(pending, null, 2));
  }
  const mailed = stories.length ? await emailStories(stories, files, brand) : 0;
  // If a delivery method is set up but nothing could be delivered, don't mark
  // the stories as made, so the next hourly run tries them again.
  const anyMethod = telegramEnabled() || emailEnabled();
  const delivered = !anyMethod || sent > 0 || mailed > 0;
  if (collector && delivered && process.env.DRY_RUN_STORIES !== "true") await collector.markMade(made, stories);
}

if (report) {
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, "report.json"), JSON.stringify({ ...report, stories }, null, 2));
}

clearInterval(keepAlive);
