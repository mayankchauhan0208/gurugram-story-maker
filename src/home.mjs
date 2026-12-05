// Property Master news homepage (docs/index.html).
// Uses relative links only, so it works on the GitHub address today and on
// propertymaster.org later without any change.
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

function img(x) {
  return x.hasCard ? `n/${x.slug}/card.jpg` : `n/${x.slug}/story.png`;
}

export function buildHome(list, brand, siteUrl, socialIcons) {
  const c = brand.colors;
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const [lead, ...rest] = list;
  const site = String(siteUrl || "").replace(/\/$/, "");
  const desc = "Hand-picked positive real estate news from Gurugram: new launches, infrastructure, approvals and growth. Updated every 2 hours by Property Master.";
  const web = (brand.socials || []).find((s) => s.type === "website");

  const leadHtml = lead ? `
    <article class="lead">
      <a class="lead-img" href="n/${esc(lead.slug)}/"><img src="${img(lead)}" alt="" fetchpriority="high"></a>
      <div class="lead-body">
        <div class="chip">${esc(lead.label || "GURUGRAM")}</div>
        <h2><a href="n/${esc(lead.slug)}/">${esc(lead.title)}</a></h2>
        ${lead.excerpt && lead.excerpt !== lead.title ? `<p class="ex">${esc(lead.excerpt)}</p>` : ""}
        <div class="meta"><span>News credit: <b>${esc(lead.source || "")}</b></span><span>${esc(ago(lead.madeAt || lead.date))}</span></div>
        <div class="actions">
          ${lead.link ? `<a class="btn" href="${esc(lead.link)}" target="_blank" rel="noopener">Read full article <span>→</span></a>` : ""}
          <a class="btn ghost" href="n/${esc(lead.slug)}/">View story</a>
        </div>
      </div>
    </article>` : `
    <article class="empty"><p>Fresh Gurugram real estate stories appear here automatically every 2 hours.</p></article>`;

  const cards = rest.slice(0, 30).map((x) => `
      <a class="card" href="n/${esc(x.slug)}/">
        <div class="card-img"><img src="${img(x)}" alt="" loading="lazy"></div>
        <div class="card-body">
          <div class="chip sm">${esc(x.label || "GURUGRAM")}</div>
          <h3>${esc(x.title)}</h3>
          <div class="meta"><span>${esc(x.source || "")}</span><span>${esc(ago(x.madeAt || x.date))}</span></div>
        </div>
      </a>`).join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(brand.brandName)} · Gurugram Real Estate News</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(brand.brandName)}">
<meta property="og:title" content="${esc(brand.brandName)} · Gurugram Real Estate News">
<meta property="og:description" content="${esc(desc)}">
${lead ? `<meta property="og:image" content="${esc(site)}/${img(lead)}">` : ""}
<meta name="theme-color" content="${c.primary}">
<link rel="icon" href="logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap" rel="stylesheet">
<style>
  :root{--red:${c.primary};--red2:${c.primaryDark};--ink:${c.dark};--muted:${c.muted};--paper:#fbf6ee;--line:#1c21261a}
  *{box-sizing:border-box;margin:0;padding:0}
  html{scroll-behavior:smooth}
  body{background:var(--paper);color:var(--ink);font-family:Inter,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased}
  a{color:inherit;text-decoration:none}
  img{display:block;max-width:100%}
  .bar{height:6px;background:var(--red)}
  .wrap{max-width:1180px;margin:0 auto;padding:0 24px}
  /* header */
  header{border-bottom:1px solid var(--line)}
  .top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0}
  .logo img{height:56px}
  .edition{text-align:right;font-family:'Source Serif 4',Georgia,serif;font-size:13px;letter-spacing:2.5px;text-transform:uppercase;border-left:3px solid var(--red);padding-left:14px;line-height:1.6}
  .edition b{display:block;color:var(--red);font-weight:600}
  /* hero */
  .hero{padding:48px 0 34px;display:grid;grid-template-columns:1.3fr 1fr;gap:40px;align-items:end;border-bottom:1px solid var(--line)}
  .kicker{font-size:13px;font-weight:800;letter-spacing:4px;color:var(--red);text-transform:uppercase}
  .hero h1{margin-top:14px;font-size:clamp(36px,5.2vw,64px);line-height:1.02;letter-spacing:-2px;font-weight:900}
  .hero h1 em{font-style:normal;color:var(--red)}
  .hero p{font-family:'Source Serif 4',Georgia,serif;font-size:19px;line-height:1.55;color:#3d4449}
  .pills{margin-top:18px;display:flex;flex-wrap:wrap;gap:8px}
  .pills span{font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;border:1.5px solid var(--line);padding:7px 12px;border-radius:99px;color:var(--muted);background:#fff8}
  /* lead story */
  .section-title{display:flex;align-items:center;gap:14px;margin:40px 0 20px;font-size:13px;font-weight:800;letter-spacing:3px;text-transform:uppercase}
  .section-title:after{content:"";flex:1;height:1px;background:var(--line)}
  .lead{display:grid;grid-template-columns:1.25fr 1fr;align-items:center;background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 20px 50px #1c212614}
  .lead-img img{width:100%;height:auto;object-fit:contain;aspect-ratio:1200/630;transition:transform .6s}
  .lead-img{overflow:hidden;align-self:stretch;display:flex;align-items:center;background:#1c2126}
  .lead:hover .lead-img img{transform:scale(1.03)}
  .lead-body{padding:34px 34px 30px;display:flex;flex-direction:column}
  .chip{align-self:flex-start;display:inline-block;background:var(--red);color:#fff;font-size:12px;font-weight:800;letter-spacing:2px;padding:7px 12px;border-radius:99px}
  .chip.sm{font-size:10.5px;padding:5px 10px;background:#e31e2414;color:var(--red)}
  .lead h2{margin-top:16px;font-size:clamp(24px,2.6vw,32px);line-height:1.15;letter-spacing:-.8px;font-weight:800}
  .lead h2 a:hover{color:var(--red)}
  .ex{margin-top:14px;font-family:'Source Serif 4',Georgia,serif;font-size:17px;line-height:1.55;color:#3d4449}
  .meta{margin-top:auto;padding-top:18px;display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--muted)}
  .meta b{color:var(--ink)}
  .actions{margin-top:18px;display:flex;gap:10px;flex-wrap:wrap}
  .btn{display:inline-flex;align-items:center;gap:8px;background:var(--red);color:#fff;font-weight:800;font-size:15px;padding:13px 22px;border-radius:99px;box-shadow:0 10px 22px #e31e2440;transition:transform .15s,background .15s}
  .btn:hover{background:var(--red2);transform:translateY(-1px)}
  .btn.ghost{background:transparent;color:var(--ink);box-shadow:none;border:1.5px solid var(--line)}
  .btn.ghost:hover{border-color:var(--ink)}
  .empty{background:#fff;border-radius:24px;padding:60px 30px;text-align:center;font-family:'Source Serif 4',Georgia,serif;font-size:19px;color:var(--muted)}
  /* grid */
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
  .card{background:#fff;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 8px 24px #1c21260d;transition:transform .2s,box-shadow .2s}
  .card:hover{transform:translateY(-3px);box-shadow:0 16px 34px #1c21261a}
  .card-img img{width:100%;aspect-ratio:1200/630;object-fit:cover}
  .card-body{padding:18px 18px 16px;display:flex;flex-direction:column;flex:1}
  .card h3{margin-top:10px;font-size:18px;line-height:1.3;letter-spacing:-.3px;font-weight:700}
  .note{margin-top:22px;text-align:center;color:var(--muted);font-size:14px}
  /* follow band */
  .band{margin:56px 0 0;background:var(--ink);color:#fff;border-radius:24px;padding:34px;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;position:relative;overflow:hidden}
  .band:before{content:"";position:absolute;right:-80px;top:-80px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,#e31e2466,transparent 70%)}
  .band h3{font-size:24px;letter-spacing:-.5px}
  .band p{margin-top:6px;color:#ffffffb3;font-size:15px}
  .soc{display:flex;gap:12px;position:relative}
  .soc a{width:48px;height:48px;border-radius:50%;background:var(--red);display:grid;place-items:center;color:#fff;transition:transform .15s}
  .soc a:hover{transform:translateY(-2px)}
  .soc svg{width:24px;height:24px}
  footer{margin-top:40px;border-top:1px solid var(--line);padding:24px 0 34px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--muted)}
  footer a{color:var(--ink);font-weight:600}
  .d-short{display:none}
  @media (max-width:900px){
    .hero{grid-template-columns:1fr;gap:18px;padding:34px 0 26px}
    .lead{grid-template-columns:1fr}
    .lead-body{padding:24px}
    .grid{grid-template-columns:1fr 1fr}
  }
  @media (max-width:600px){
    .wrap{padding:0 16px}
    .logo img{height:44px}
    .edition{font-size:10.5px;letter-spacing:1.5px;padding-left:10px}
    .d-long{display:none}.d-short{display:inline}
    .grid{grid-template-columns:1fr}
    .band{padding:26px}
    .meta{flex-direction:column;gap:4px}
  }
</style></head>
<body>
<div class="bar"></div>
<header><div class="wrap top">
  <a class="logo" href="./"><img src="logo.png" alt="${esc(brand.brandName)}"></a>
  <div class="edition"><b>Gurugram Edition</b><span class="d-long">${esc(today)}</span><span class="d-short">${esc(fmt(new Date()))}</span></div>
</div></header>

<main class="wrap">
  <section class="hero">
    <div>
      <div class="kicker">Gurugram Real Estate News</div>
      <h1>The good news from <em>Gurugram's</em> property market.</h1>
    </div>
    <div>
      <p>${esc(desc)}</p>
      <div class="pills"><span>New launches</span><span>Infrastructure</span><span>Approvals</span><span>Price growth</span></div>
    </div>
  </section>

  <div class="section-title">Latest</div>
  ${leadHtml}

  ${rest.length ? `<div class="section-title">More stories</div><div class="grid">${cards}</div>` : ""}
  <p class="note">New stories are added automatically every 2 hours. Every headline links to its original publisher.</p>

  <section class="band">
    <div><h3>Follow ${esc(brand.brandName)}</h3><p>Personal · Professional · Prompt. Gurugram property updates, every day.</p></div>
    <div class="soc">${socialIcons}</div>
  </section>

  <footer>
    <span>© ${new Date().getFullYear()} ${esc(brand.brandName)} Pvt Ltd</span>
    <span>News belongs to the credited publishers.${web ? ` · <a href="${esc(web.url)}" target="_blank" rel="noopener">${esc(String(web.url).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>` : ""}</span>
  </footer>
</main>
</body></html>`;
}
