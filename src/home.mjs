// Property Master news website: home page (all news stacked in a list) and one
// article subpage per story. Both share the same header (branding) and footer
// (social media). Links are relative, so the site works on the GitHub address
// today and on propertymaster.org later without changes.
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function fmt(date) {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

function ago(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const h = Math.round((Date.now() - d.getTime()) / 36e5);
  if (h < 1) return "Just now";
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const days = Math.round(h / 24);
  return days <= 6 ? `${days} day${days === 1 ? "" : "s"} ago` : fmt(date);
}

// Thumbnail = the article's own photo (no custom card): the saved copy if we
// have one, else the publisher's photo address, else the story image.
const fallbackImg = (x, base) => `${base}n/${x.slug}/${x.hasCard ? "card.jpg" : "story.png"}`;
// The publisher's live photo comes first, so the site always shows the same
// picture as the article even if the publisher changes it later. Our saved
// (upscaled) copy is used if the publisher's photo is small-only or fails.
const savedImg = (x, base) => x.hasPhoto ? `${base}n/${x.slug}/photo.jpg` : fallbackImg(x, base);
const thumb = (x, base) => /^https?:/.test(x.photo || "") && !x.upscaled ? x.photo : savedImg(x, base);
const cleanUrl = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function styles(c) {
  return `
  :root{--red:${c.primary};--red2:${c.primaryDark};--ink:${c.dark};--muted:${c.muted};--paper:#fbf6ee;--line:#1c21261a}
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--paper);color:var(--ink);font-family:Inter,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;min-height:100vh;display:flex;flex-direction:column}
  a{color:inherit;text-decoration:none}
  img{display:block;max-width:100%}
  .serif{font-family:'Source Serif 4',Georgia,serif}
  .wrap{width:100%;max-width:1100px;margin:0 auto;padding:0 24px}
  /* header: branding */
  .bar{height:6px;background:var(--red)}
  .masthead{background:#fff;border-bottom:1px solid var(--line)}
  .mast{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0}
  .logo img{height:58px}
  .mast-right{display:flex;align-items:center;gap:22px}
  .tagline{font-size:12px;font-weight:800;letter-spacing:3px;text-transform:uppercase;color:var(--muted);border-right:1px solid var(--line);padding-right:22px}
  .cta{display:inline-flex;align-items:center;gap:8px;background:var(--red);color:#fff;font-weight:800;font-size:14px;padding:12px 20px;border-radius:99px;box-shadow:0 8px 18px #e31e2433;white-space:nowrap}
  .cta:hover{background:var(--red2)}
  nav.menu{background:var(--ink)}
  nav.menu .wrap{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
  nav.menu a{color:#ffffffcc;font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;padding:13px 14px;white-space:nowrap;border-bottom:3px solid transparent}
  nav.menu a:hover,nav.menu a.on{color:#fff;border-bottom-color:var(--red)}
  main{flex:1}
  /* page title */
  .page-head{padding:38px 0 22px;border-bottom:2px solid var(--ink);display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap}
  .kicker{font-size:12px;font-weight:800;letter-spacing:4px;color:var(--red);text-transform:uppercase}
  .page-head h1{margin-top:8px;font-size:clamp(30px,4.4vw,48px);line-height:1.05;letter-spacing:-1.5px;font-weight:900}
  .page-head p{max-width:420px;font-family:'Source Serif 4',Georgia,serif;font-size:16px;line-height:1.5;color:#3d4449}
  /* stacked news list */
  .news{list-style:none}
  .day{margin-top:30px;padding:8px 0;font-size:12px;font-weight:800;letter-spacing:3px;text-transform:uppercase;color:var(--red);border-bottom:2px solid var(--ink)}
  .row{display:grid;grid-template-columns:300px 1fr;gap:28px;padding:28px 0;border-bottom:1px solid var(--line);align-items:center}
  .row:first-child .row-title{font-size:clamp(22px,2.6vw,30px)}
  .row-img{border-radius:14px;overflow:hidden;background:#1c2126;box-shadow:0 8px 22px #1c212612}
  .row-img img{width:100%;aspect-ratio:1200/630;object-fit:cover;transition:transform .5s}
  .row:hover .row-img img{transform:scale(1.04)}
  .chip{display:inline-block;background:#e31e2414;color:var(--red);font-size:11px;font-weight:800;letter-spacing:2px;padding:5px 10px;border-radius:99px}
  .row-title{margin-top:10px;font-size:22px;line-height:1.22;letter-spacing:-.5px;font-weight:800}
  .row:hover .row-title{color:var(--red)}
  .row-ex{margin-top:8px;font-family:'Source Serif 4',Georgia,serif;font-size:16px;line-height:1.55;color:#3d4449;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .meta{margin-top:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--muted)}
  .meta b{color:var(--ink)}
  .dot{width:4px;height:4px;border-radius:50%;background:#1c212640}
  .more{margin-left:auto;color:var(--red);font-weight:800}
  .empty{padding:70px 0;text-align:center;font-family:'Source Serif 4',Georgia,serif;font-size:19px;color:var(--muted)}
  /* article subpage */
  .crumbs{padding:22px 0 0;font-size:13px;color:var(--muted)}
  .crumbs a{color:var(--red);font-weight:700}
  article.story{max-width:780px;margin:0 auto;padding:18px 0 10px}
  article.story .chip{background:var(--red);color:#fff}
  article.story h1{margin-top:14px;font-size:clamp(28px,4.2vw,44px);line-height:1.12;letter-spacing:-1.2px;font-weight:900}
  .byline{margin-top:16px;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:14px;color:var(--muted)}
  .byline b{color:var(--ink)}
  .hero-img{margin-top:22px;border-radius:18px;overflow:hidden;background:#1c2126}
  .hero-img img{width:100%;height:auto;max-height:520px;object-fit:contain;margin:0 auto}
  .lede{margin-top:24px;font-family:'Source Serif 4',Georgia,serif;font-size:20px;line-height:1.65;color:#2b3135}
  .source-box{margin-top:28px;background:#fff;border-left:5px solid var(--red);border-radius:14px;padding:22px 24px;display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;box-shadow:0 10px 28px #1c21260d}
  .source-box p{font-size:15px;color:var(--muted);line-height:1.5}
  .source-box p b{color:var(--ink);display:block;font-size:17px}
  .btn{display:inline-flex;align-items:center;gap:8px;background:var(--red);color:#fff;font-weight:800;font-size:15px;padding:14px 24px;border-radius:99px;box-shadow:0 10px 22px #e31e2440;transition:background .15s,transform .15s;white-space:nowrap}
  .btn:hover{background:var(--red2);transform:translateY(-1px)}
  .share{margin-top:18px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:13px;font-weight:700;color:var(--muted);letter-spacing:1px;text-transform:uppercase}
  .share a{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--line);border-radius:99px;padding:8px 14px;color:var(--ink);text-transform:none;letter-spacing:0;font-size:14px}
  .share a:hover{border-color:var(--ink)}
  .section-title{display:flex;align-items:center;gap:14px;margin:48px 0 4px;font-size:13px;font-weight:800;letter-spacing:3px;text-transform:uppercase}
  .section-title:after{content:"";flex:1;height:1px;background:var(--line)}
  /* footer: social media */
  footer.site{margin-top:60px;background:var(--ink);color:#fff;text-align:center}
  .foot-brand{background:#fff;border-top:6px solid var(--red);padding:26px 0}
  .foot-brand img{height:64px;margin:0 auto}
  .foot{padding:36px 0 30px}
  .foot p{color:#ffffffb3;font-size:16px;line-height:1.6;max-width:520px;margin:0 auto}
  .foot .motto{margin-top:6px;font-size:12px;font-weight:800;letter-spacing:4px;text-transform:uppercase;color:var(--red)}
  .follow{margin-top:26px}
  .follow h3{font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#ffffff8c;margin-bottom:14px;font-weight:700}
  .soc{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
  .soc a{width:50px;height:50px;border-radius:50%;background:var(--red);display:grid;place-items:center;color:#fff;transition:transform .15s,background .15s}
  .soc a:hover{transform:translateY(-2px);background:var(--red2)}
  .soc svg{width:24px;height:24px}
  .legal{border-top:1px solid #ffffff1f;padding:18px 0 24px;font-size:13px;line-height:1.7;color:#ffffff8c}
  .legal a{color:#fff;font-weight:600}
  .legal .sep{margin:0 8px;opacity:.5}
  @media (max-width:800px){
    .row{grid-template-columns:132px 1fr;gap:16px;padding:20px 0;align-items:start}
    .row-img{border-radius:10px}
    .row-title,.row:first-child .row-title{font-size:17px;margin-top:6px}
    .row-ex,.more{display:none}
    .chip{font-size:10px;padding:4px 8px}
    .meta{font-size:12px;margin-top:8px;flex-direction:column;align-items:flex-start;gap:2px}
    .meta .dot{display:none}
    .tagline{display:none}
  }
  @media (max-width:560px){
    .wrap{padding:0 16px}
    .logo img{height:44px}
    .tagline{display:none}
    .cta{font-size:12.5px;padding:10px 14px}
    .row{grid-template-columns:110px 1fr}
    .lede{font-size:18px}
    .source-box{padding:18px}
    .btn{width:100%;justify-content:center}
    .legal .sep{display:block;height:0;overflow:hidden;margin:0}
  }`;
}

function page({ title, desc, image, url, brand, base, active, body, type = "website" }) {
  const today = new Date();
  const web = (brand.socials || []).find((s) => s.type === "website");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(brand.brandName)} · Gurugram Real Estate News">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image">` : ""}
${url ? `<meta property="og:url" content="${esc(url)}"><link rel="canonical" href="${esc(url)}">` : ""}
<meta name="theme-color" content="${brand.colors.primary}">
<link rel="icon" href="${base}logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap" rel="stylesheet">
<style>${styles(brand.colors)}</style></head>
<body>
<header>
  <div class="bar"></div>
  <div class="masthead"><div class="wrap mast">
    <a class="logo" href="${base}"><img src="${base}logo.png" alt="${esc(brand.brandName)}"></a>
    <div class="mast-right">
      <span class="tagline">Gurugram Real Estate News</span>
      ${web ? `<a class="cta" href="${esc(web.url)}" target="_blank" rel="noopener">Explore Properties <span>→</span></a>` : ""}
    </div>
  </div></div>
</header>
<main>${body}</main>
<footer class="site" id="follow">
  <div class="foot-brand"><a href="${base}"><img src="${base}logo.png" alt="${esc(brand.brandName)}"></a></div>
  <div class="wrap">
    <div class="foot">
      <p>Your partner for homes and investments in Gurugram.</p>
      <div class="follow"><h3>Follow us</h3><div class="soc">${brand._icons || ""}</div></div>
    </div>
    <div class="legal">
      © ${today.getFullYear()} ${esc(brand.brandName)} Pvt Ltd<span class="sep">|</span>News and images are credited to their original publishers${web ? `<span class="sep">|</span><a href="${esc(web.url)}" target="_blank" rel="noopener">${esc(cleanUrl(web.url))}</a>` : ""}
    </div>
  </div>
</footer>
</body></html>`;
}

function row(x, base) {
  return `<li><a class="row" href="${base}n/${esc(x.slug)}/">
    <div class="row-img"><img src="${esc(thumb(x, base))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${savedImg(x, base)}'"></div>
    <div>
      <span class="chip">${esc(x.label || "GURUGRAM")}</span>
      <h2 class="row-title">${esc(x.title)}</h2>
      ${x.excerpt ? `<p class="row-ex">${esc(x.excerpt)}</p>` : ""}
      <div class="meta"><span>News credit: <b>${esc(x.source || "")}</b></span><span class="dot"></span><span>${esc(fmt(x.date || x.madeAt))}</span><span class="more">Read more →</span></div>
    </div>
  </a></li>`;
}

// Newest news first (by the article's own date), grouped under a date heading.
const newsTime = (x) => { const t = new Date(x.date || x.madeAt || 0).getTime(); return Number.isNaN(t) ? 0 : t; };
const byDate = (list) => [...list].sort((a, b) => newsTime(b) - newsTime(a));
const dayLabel = (x) => new Date(newsTime(x)).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
function dateGroups(list, base) {
  const groups = [];
  for (const x of list) {
    const day = dayLabel(x);
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [] });
    groups[groups.length - 1].items.push(x);
  }
  return groups.map((g) => `<div class="day">${esc(g.day)}</div><ul class="news">${g.items.map((x) => row(x, base)).join("")}</ul>`).join("");
}

export function buildHome(list, brand, siteUrl, socialIcons) {
  const site = String(siteUrl || "").replace(/\/$/, "");
  brand._icons = socialIcons;
  const desc = "New launches, infrastructure, approvals and market trends. Everything happening in Gurugram real estate, in one place.";
  const body = `<div class="wrap">
    <div class="page-head">
      <div><div class="kicker">Gurugram Real Estate</div><h1>Latest News</h1></div>
      <p>${esc(desc)}</p>
    </div>
    ${byDate(list).slice(0, 100).length ? dateGroups(byDate(list).slice(0, 100), "") : ""}
  </div>`;
  return page({ title: `${brand.brandName} · Gurugram Real Estate News`, desc, image: list[0] ? (/^https?:/.test(thumb(list[0], "")) ? thumb(list[0], "") : `${site}/${thumb(list[0], "")}`) : `${site}/logo.png`, url: `${site}/`, brand, base: "", active: "home", body });
}

export function buildArticle(x, list, brand, siteUrl, socialIcons) {
  const site = String(siteUrl || "").replace(/\/$/, "");
  brand._icons = socialIcons;
  const base = "../../";
  const url = `${site}/n/${x.slug}/`;
  const fallback = x.hasCard ? "card.jpg" : "story.png";
  const saved = x.hasPhoto ? "photo.jpg" : fallback;
  const photo = /^https?:/.test(x.photo || "") && !x.upscaled ? x.photo : saved;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${x.title}\n${url}`)}`;
  const others = byDate(list).filter((o) => o.slug !== x.slug).slice(0, 5);
  const body = `<div class="wrap">
    <div class="crumbs"><a href="${base}">Latest News</a> / ${esc(x.label || "Gurugram")}</div>
    <article class="story">
      <span class="chip">${esc(x.label || "GURUGRAM")}</span>
      <h1>${esc(x.title)}</h1>
      <div class="byline"><span>News credit: <b>${esc(x.source || "original source")}</b></span>${fmt(x.date) ? `<span class="dot"></span><span>${esc(fmt(x.date))}</span>` : ""}</div>
      <div class="hero-img"><img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${saved}'"></div>
      ${x.excerpt ? `<p class="lede">${esc(x.excerpt)}</p>` : ""}
      <div class="source-box">
        <p>This story was first published by<b>${esc(x.source || "the original publisher")}</b></p>
        ${x.link ? `<a class="btn" href="${esc(x.link)}" target="_blank" rel="noopener">Read full article →</a>` : ""}
      </div>
      <div class="share">Share
        <a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>
        <a href="#" onclick="navigator.clipboard&&navigator.clipboard.writeText(location.href);this.textContent='Link copied';return false">Copy link</a>
      </div>
    </article>
    ${others.length ? `<div class="section-title">More Gurugram news</div><ul class="news">${others.map((o) => row(o, base)).join("")}</ul>` : ""}
  </div>`;
  return page({ title: `${x.title} · ${brand.brandName}`, desc: x.excerpt || x.title, image: /^https?:/.test(photo) ? photo : `${url}${photo}`, url, brand, base, active: "", body, type: "article" });
}
