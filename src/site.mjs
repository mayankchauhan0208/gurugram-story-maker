// Builds the free Property Master news website (GitHub Pages, /docs folder):
//   docs/index.html            latest stories
//   docs/n/<id>/index.html     one page per story (photo, headline, a few lines,
//                               news credit, "Read the full article", socials)
//   docs/news.json              list used to build the home page
import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const docs = path.join(root, "docs");
const ICONS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
  facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z" fill="currentColor"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'
};
const NAMES = { instagram: "Instagram", youtube: "YouTube", website: "Website", linkedin: "LinkedIn", facebook: "Facebook", whatsapp: "WhatsApp" };
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function storySlug(story) {
  const d = new Date(story.date);
  const day = Number.isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
  const words = String(story.title).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+[^-]*$/, "");
  return `${day}-${words || "story"}`;
}

// Short, stable id per story so the QR code stays small and easy to scan.
export function storyId(story) {
  let h = 2166136261;
  for (const ch of `${storySlug(story)}|${story.link || ""}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(36).padStart(6, "0").slice(-6);
}

// Share link: shows a rich preview card, then opens the original article.
export function storyShareUrl(siteUrl, story) {
  return `${siteUrl.replace(/\/$/, "")}/go/${storyId(story)}/`;
}

export function storyPageUrl(siteUrl, story) {
  return `${siteUrl.replace(/\/$/, "")}/n/${storyId(story)}/`;
}

function css(c) {
  return `*{box-sizing:border-box;margin:0;padding:0}
  body{background:#fbf6ee;color:${c.dark};font-family:Inter,'Helvetica Neue',Arial,sans-serif;border-top:6px solid ${c.primary};border-bottom:6px solid ${c.primary};min-height:100vh}
  a{color:inherit}
  .wrap{max-width:720px;margin:0 auto;padding:22px 18px 40px}
  header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px solid #1c21261f}
  header img{height:52px}
  .ed{font-family:Georgia,serif;font-size:12px;letter-spacing:2px;text-align:right;border-left:2px solid ${c.primary};padding-left:10px;line-height:1.6}
  .ed b{display:block;color:${c.primary}}
  .photo{margin:18px -18px 0;}
  .photo img{width:100%;display:block}
  .label{margin-top:18px;color:${c.primary};font-weight:900;font-size:13px;letter-spacing:3px}
  h1{margin-top:8px;font-size:28px;line-height:1.18;letter-spacing:-.5px}
  .ex{margin-top:14px;font-family:Georgia,serif;font-size:18px;line-height:1.55;color:#3d4449}
  .credit{margin-top:16px;font-size:14px;color:${c.muted}} .credit b{color:${c.dark}}
  .btn{display:block;margin-top:20px;background:${c.primary};color:#fff;text-decoration:none;text-align:center;font-weight:800;font-size:18px;padding:16px;border-radius:99px;box-shadow:0 10px 22px ${c.primary}44}
  .follow{margin-top:30px;padding-top:20px;border-top:1px solid #1c21261f;text-align:center}
  .follow p{font-weight:800;margin-bottom:12px}
  .soc{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
  .soc{gap:14px}
  .soc a{width:52px;height:52px;border-radius:50%;background:${c.primary};color:#fff;display:grid;place-items:center;box-shadow:0 6px 16px ${c.primary}44}
  .soc a svg{width:26px;height:26px}
  .list a.item{display:flex;gap:14px;text-decoration:none;padding:16px 0;border-bottom:1px solid #1c21261a}
  .list img{width:110px;height:110px;object-fit:cover;border-radius:12px;flex:none}
  .list h2{font-size:17px;line-height:1.3}
  .list .meta{margin-top:6px;font-size:13px;color:${c.muted}}
  .more{display:block;margin-top:22px;text-align:center;color:${c.muted};font-size:14px}`;
}

function socials(brand) {
  return (brand.socials || []).filter((s) => s.url)
    .map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${NAMES[s.type] || s.type}" title="${NAMES[s.type] || s.type}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[s.type] || ICONS.website}</svg></a>`).join("");
}

function head(title, desc, image, url, brand) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  ${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image">` : ""}
  <meta property="og:url" content="${esc(url)}"><meta property="og:site_name" content="${esc(brand.brandName)} News">
  <link rel="icon" href="${esc(url.split("/n/")[0])}/logo.png">
  <style>${css(brand.colors)}</style></head>`;
}

function headerHtml(siteUrl) {
  const now = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return `<header><a href="${esc(siteUrl)}/"><img src="${esc(siteUrl)}/logo.png" alt="Property Master"></a><div class="ed"><b>GURUGRAM EDITION</b>${esc(now)}</div></header>`;
}

function fmt(date) {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export async function publishStories(stories, files, brand, siteUrl) {
  if (!stories.length) return;
  await fs.mkdir(path.join(docs, "n"), { recursive: true });
  await fs.copyFile(path.join(root, brand.logo), path.join(docs, "logo.png")).catch(() => {});
  await fs.writeFile(path.join(docs, ".nojekyll"), "");
  let list = [];
  try { list = JSON.parse(await fs.readFile(path.join(docs, "news.json"), "utf8")); } catch {}

  for (const [i, story] of stories.entries()) {
    const slug = storyId(story);
    const url = storyPageUrl(siteUrl, story);
    const dir = path.join(docs, "n", slug);
    await fs.mkdir(dir, { recursive: true });
    if (files[i]) await fs.copyFile(files[i], path.join(dir, "story.png"));
    const card = files[i] ? files[i].replace(/\.png$/, "-card.jpg") : "";
    const hasCard = card && (await fs.access(card).then(() => true).catch(() => false));
    if (hasCard) await fs.copyFile(card, path.join(dir, "card.jpg"));
    const preview = hasCard ? `${url}card.jpg` : `${url}story.png`;
    const photo = /^https?:/.test(story.image || "") ? story.image : "";
    const desc = story.excerpt || story.description || story.title;
    const html = `${head(story.title, desc, preview, url, brand)}<body><div class="wrap">
      ${headerHtml(siteUrl)}
      ${photo ? `<div class="photo"><img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" onerror="this.src='story.png'"></div>` : `<div class="photo"><img src="story.png" alt=""></div>`}
      <div class="label">${esc(story.label || "GURUGRAM REAL ESTATE")}</div>
      <h1>${esc(story.title)}</h1>
      ${desc && desc !== story.title ? `<p class="ex">${esc(desc)}</p>` : ""}
      <p class="credit">News credit: <b>${esc(story.source || "original source")}</b>${fmt(story.date) ? ` · ${esc(fmt(story.date))}` : ""}</p>
      <a class="btn" href="${esc(story.link)}" target="_blank" rel="noopener">Read the full article →</a>
      <div class="follow"><div class="soc">${socials(brand)}</div></div>
      <a class="more" href="${esc(siteUrl)}/">More Gurugram real estate news</a>
    </div></body></html>`;
    await fs.writeFile(path.join(dir, "index.html"), html);

    // /go/<id>/ : link-preview card for captions; taps go straight to the article
    const goDir = path.join(docs, "go", slug);
    await fs.mkdir(goDir, { recursive: true });
    const goUrl = `${siteUrl.replace(/\/$/, "")}/go/${slug}/`;
    const shareDesc = `${desc && desc !== story.title ? desc.slice(0, 180) : "Gurugram real estate news"} · News credit: ${story.source || "original source"} · via ${brand.brandName}`;
    await fs.writeFile(path.join(goDir, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(story.title)}</title>
  <meta name="description" content="${esc(shareDesc)}">
  <meta property="og:type" content="article"><meta property="og:site_name" content="${esc(brand.brandName)} · Gurugram Real Estate">
  <meta property="og:title" content="${esc(story.title)}"><meta property="og:description" content="${esc(shareDesc)}">
  <meta property="og:image" content="${esc(preview)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta property="og:url" content="${esc(goUrl)}"><meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${esc(story.link)}">
  <script>location.replace(${JSON.stringify(String(story.link))});</script>
  <style>body{font-family:Arial,sans-serif;background:#fbf6ee;color:#1c2126;text-align:center;padding:60px 20px;border-top:6px solid #e31e24}a{color:#e31e24;font-weight:700}</style>
  </head><body><p>Opening the full article…</p><p><a href="${esc(story.link)}">Tap here if it doesn't open</a></p></body></html>`);
    list = list.filter((x) => x.slug !== slug);
    list.unshift({ slug, title: story.title, source: story.source, date: story.date, label: story.label, madeAt: new Date().toISOString() });
  }
  list = list.slice(0, 300);
  await fs.writeFile(path.join(docs, "news.json"), JSON.stringify(list, null, 2));

  const items = list.slice(0, 60).map((x) => `<a class="item" href="${esc(siteUrl)}/n/${esc(x.slug)}/"><img src="${esc(siteUrl)}/n/${esc(x.slug)}/story.png" alt="" loading="lazy"><div><div class="label" style="margin:0">${esc(x.label || "")}</div><h2>${esc(x.title)}</h2><div class="meta">${esc(x.source || "")}${fmt(x.date) ? ` · ${esc(fmt(x.date))}` : ""}</div></div></a>`).join("");
  const index = `${head(`${brand.brandName}: Gurugram Real Estate News`, "Positive Gurugram real estate news, updated every hour.", `${siteUrl}/logo.png`, `${siteUrl}/`, brand)}<body><div class="wrap">
    ${headerHtml(siteUrl)}
    <h1 style="margin-top:18px">Gurugram Real Estate News</h1>
    <div class="list">${items}</div>
    <div class="follow"><div class="soc">${socials(brand)}</div></div>
  </div></body></html>`;
  await fs.writeFile(path.join(docs, "index.html"), index);
  console.log(`Published ${stories.length} story page(s) to the news website.`);
}
