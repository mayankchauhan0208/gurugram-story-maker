// 10 story layouts. Pick one with "template" in config/brand.json (1-10).
// Every layout keeps: logo, news credit + date, "tap the link" space for the
// Instagram link sticker, and the social icons row.

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const TEMPLATE_NAMES = {
  1: "Clean Card",
  2: "Full Photo",
  3: "Breaking News",
  4: "Dark Premium",
  5: "Newspaper",
  6: "Diagonal Split",
  7: "Highlight",
  8: "Minimal",
  9: "Bold Red",
  10: "Magazine Cover",
  11: "Light Blend",
  12: "Light Blend Centered",
  13: "Light Blend Ribbon",
  14: "Light Blend Edition"
};

const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>';
const TREND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>';

function size(title, big, small) {
  const n = title.length;
  if (n <= 60) return big;
  if (n <= 90) return Math.round(big * 0.88);
  if (n <= 120) return Math.round(big * 0.78);
  return small;
}

// Shared pieces ------------------------------------------------------------
function base(c, font, extra) {
  return `*{margin:0;padding:0;box-sizing:border-box}
  body{width:1080px;height:1920px;overflow:hidden;font-family:${font};position:relative}
  a{color:inherit;text-decoration:none}
  .logo{height:110px;object-fit:contain;display:block}
  .soc{width:62px;height:62px;border-radius:50%;display:grid;place-items:center}
  .soc svg{width:34px;height:34px}
  .socials{display:flex;gap:14px}
  .tap{display:inline-flex;align-items:center;gap:12px;font-weight:800;font-size:28px}
  .tap svg{width:30px;height:30px}
  .chip svg{width:30px;height:30px}
  ${extra}`;
}

function logoTag(d, cls = "logo") {
  return d.logo ? `<img class="${cls}" src="${d.logo}">` : `<div class="${cls}" style="font-size:54px;font-weight:900">${esc(d.brand.brandName)}</div>`;
}

function photoTag(d, id = "ph") {
  return d.photo ? `<img id="${id}" src="${esc(d.photo)}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block">` : "";
}

function credit(d) {
  return `${esc(d.story.source || "Original source")}${d.date ? ` · ${esc(d.date)}` : ""}`;
}

// When there is no photo, layouts that need one fall back to a brand pattern.
function photoOrPattern(d, c) {
  return d.photo ? photoTag(d) : `<div style="width:100%;height:100%;background:
    repeating-linear-gradient(135deg, ${c.primary} 0 40px, ${c.primaryDark} 40px 80px)"></div>`;
}

// Layouts ---------------------------------------------------------------------

// 1. Clean Card — white, photo card, credit box
function t1(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff;color:${c.dark}}
    .s1{position:absolute;right:-180px;top:-120px;width:520px;height:520px;transform:rotate(30deg);background:linear-gradient(135deg,${c.primary},${c.primaryDark});border-radius:60px;opacity:${d.photo ? .18 : .95}}
    .s2{position:absolute;right:120px;top:-260px;width:220px;height:520px;transform:rotate(30deg);background:${c.dark};border-radius:40px;opacity:${d.photo ? .12 : .9}}
    .w{position:absolute;left:80px;right:80px;top:210px}
    .photo{margin-top:30px;height:440px;border-radius:30px;overflow:hidden;position:relative;box-shadow:0 18px 40px #0000002a}
    .pill{background:${c.primary};color:#fff;border-radius:99px;padding:14px 28px;font-size:25px;font-weight:800;letter-spacing:4px;display:inline-block}
    .photo .pill{position:absolute;left:24px;top:24px}
    .chip{margin-top:34px;display:inline-flex;align-items:center;gap:14px;background:${c.dark};color:#fff;font-weight:800;font-size:27px;letter-spacing:3px;padding:13px 24px;border-radius:14px}
    .chip svg{color:${c.primary}}
    h1{margin-top:24px;font-weight:850;line-height:1.1;letter-spacing:-1.5px;font-size:${size(title, d.photo ? 70 : 86, 58)}px}
    .credit{margin-top:30px;background:#f4f5f6;border-left:10px solid ${c.primary};border-radius:20px;padding:24px 30px}
    .k{font-size:22px;font-weight:800;letter-spacing:3px;color:${c.primary}}
    .src{margin-top:6px;font-size:32px;font-weight:800}
    .tap{margin-top:12px;color:${c.primary}}
    .foot{position:absolute;left:80px;bottom:250px;display:flex;align-items:center;gap:24px;font-size:28px;font-weight:800}
    .soc{background:${c.primary};color:#fff}`)}</style>
  <div class="s1"></div><div class="s2"></div>
  <div class="w">${logoTag(d)}
    ${d.photo ? `<div class="photo">${photoTag(d)}<div class="pill">${esc(d.brand.topLabel)}</div></div>` : `<div style="margin-top:34px"><span class="pill">${esc(d.brand.topLabel)}</span></div>`}
    <div class="chip">${TREND}${esc(story.label)}</div>
    <h1>${esc(title)}</h1>
    <div class="credit"><div class="k">NEWS CREDIT</div><div class="src">${credit(d)}</div><div class="tap">Tap the link to read the full news ${ARROW}</div></div>
  </div>
  <div class="foot">Follow Property Master <div class="socials">${d.icons}</div></div>`;
}

// 2. Full Photo — photo fills the top, white text on dark fade
function t2(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:${c.dark};color:#fff}
    .ph{position:absolute;inset:0 0 auto 0;height:1250px}
    .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#000a 0%,#0000 22%,#0000 38%,${c.dark}dd 62%,${c.dark} 100%)}
    .top{position:absolute;left:70px;top:200px;right:70px;display:flex;justify-content:space-between;align-items:center}
    .logobox{background:#fff;border-radius:22px;padding:16px 22px}
    .logobox .logo{height:84px}
    .loc{background:${c.primary};font-weight:800;font-size:24px;letter-spacing:3px;padding:12px 22px;border-radius:12px}
    .w{position:absolute;left:70px;right:70px;top:880px}
    .chip{display:inline-flex;align-items:center;gap:12px;color:${c.primary};font-weight:900;font-size:30px;letter-spacing:4px}
    h1{margin-top:18px;font-weight:850;line-height:1.08;letter-spacing:-1.5px;font-size:${size(title, 84, 60)}px}
    .line{margin-top:30px;border-top:2px solid #ffffff33;padding-top:24px;font-size:28px;color:#ffffffcc}
    .line b{color:#fff}
    .tap{margin-top:14px;color:${c.primary}}
    .foot{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:28px;font-weight:800}
    .soc{background:#ffffff1f;color:#fff}`)}</style>
  <div class="ph">${photoOrPattern(d, c)}</div>
  <div class="top"><div class="logobox">${logoTag(d)}</div><div class="loc">GURUGRAM</div></div>
  <div class="w"><div class="chip">${TREND}${esc(story.label)}</div><h1>${esc(title)}</h1>
    <div class="line">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="foot">Follow us <div class="socials">${d.icons}</div></div>`;
}

// 3. Breaking News — red header band, news-channel feel
function t3(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#f2f3f5;color:${c.dark}}
    .head{position:absolute;left:0;right:0;top:0;height:470px;background:${c.primary}}
    .head .logobox{position:absolute;left:70px;top:200px;background:#fff;border-radius:20px;padding:14px 20px}
    .head .logo{height:80px}
    .brk{position:absolute;right:70px;top:225px;color:#fff;font-weight:900;font-size:40px;letter-spacing:2px;display:flex;align-items:center;gap:14px}
    .dot{width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 0 0 8px #ffffff44}
    .flow{position:absolute;left:50px;right:50px;top:360px}
    .card{background:#fff;border-radius:26px;overflow:hidden;box-shadow:0 20px 50px #0002}
    .ph{height:470px}
    .body{padding:34px 40px 36px}
    .tag{display:inline-block;background:${c.dark};color:#fff;font-weight:800;font-size:24px;letter-spacing:3px;padding:10px 20px;border-radius:8px}
    h1{margin-top:20px;font-weight:850;line-height:1.1;letter-spacing:-1px;font-size:${size(title, 68, 52)}px}
    .ticker{margin:34px -50px 0;background:${c.dark};color:#fff;padding:22px 70px;font-size:28px;font-weight:700}
    .ticker b{color:${c.primary}}
    .tap{margin:22px 20px 0;color:${c.primary}}
    .foot{position:absolute;left:70px;bottom:250px;display:flex;align-items:center;gap:22px;font-size:28px;font-weight:800}
    .soc{background:${c.dark};color:#fff}`)}</style>
  <div class="head"><div class="logobox">${logoTag(d)}</div><div class="brk"><span class="dot"></span>GURUGRAM NEWS</div></div>
  <div class="flow"><div class="card">${d.photo ? `<div class="ph">${photoTag(d)}</div>` : ""}<div class="body"><span class="tag">${esc(story.label)}</span><h1>${esc(title)}</h1></div></div>
  <div class="ticker"><b>SOURCE</b> &nbsp; ${credit(d)}</div>
  <div class="tap">Tap the link to read the full news ${ARROW}</div></div>
  <div class="foot">Follow Property Master <div class="socials">${d.icons}</div></div>`;
}

// 4. Dark Premium — charcoal with red glow, luxury feel
function t4(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:radial-gradient(900px 700px at 100% 0%, ${c.primary}55, transparent 60%), radial-gradient(700px 700px at 0% 100%, ${c.primary}30, transparent 60%), #121519;color:#fff}
    .w{position:absolute;left:80px;right:80px;top:210px}
    .logobox{display:inline-block;background:#fff;border-radius:22px;padding:16px 22px}
    .logobox .logo{height:84px}
    .ph{margin-top:40px;height:520px;border-radius:34px;overflow:hidden;border:2px solid #ffffff22}
    .chip{margin-top:40px;display:inline-flex;align-items:center;gap:12px;border:2px solid ${c.primary};color:#fff;font-weight:800;font-size:26px;letter-spacing:4px;padding:12px 22px;border-radius:99px}
    .chip svg{color:${c.primary}}
    h1{margin-top:26px;font-weight:800;line-height:1.1;letter-spacing:-1px;font-size:${size(title, d.photo ? 68 : 84, 54)}px}
    .credit{margin-top:34px;font-size:27px;color:#ffffffaa}
    .credit b{color:#fff}
    .tap{margin-top:14px;color:${c.primary}}
    .foot{position:absolute;left:80px;right:80px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:26px;font-weight:700;color:#ffffffcc;letter-spacing:2px}
    .soc{border:2px solid #ffffff44;color:#fff}`)}</style>
  <div class="w"><div class="logobox">${logoTag(d)}</div>
    ${d.photo ? `<div class="ph">${photoTag(d)}</div>` : ""}
    <div class="chip">${TREND}${esc(story.label)}</div><h1>${esc(title)}</h1>
    <div class="credit">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="foot">GURUGRAM REAL ESTATE <div class="socials">${d.icons}</div></div>`;
}

// 5. Newspaper — paper texture, serif masthead
function t5(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#f6f1e7;color:#1b1b1b}
    .w{position:absolute;left:70px;right:70px;top:200px}
    .mast{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:6px double #1b1b1b;padding-bottom:16px}
    .mast .logo{height:90px}
    .ed{font-family:Georgia,serif;font-size:24px;text-align:right;line-height:1.4}
    .sec{margin-top:18px;display:flex;justify-content:space-between;font-family:Georgia,serif;font-size:24px;letter-spacing:3px;border-bottom:2px solid #1b1b1b;padding-bottom:12px}
    .sec b{color:${c.primary}}
    h1{margin-top:30px;font-family:Georgia,'Times New Roman',serif;font-weight:700;line-height:1.08;font-size:${size(title, d.photo ? 74 : 90, 58)}px}
    .ph{margin-top:30px;height:470px;filter:saturate(.9) contrast(1.05);border:2px solid #1b1b1b}
    .cap{margin-top:10px;font-family:Georgia,serif;font-style:italic;font-size:23px;color:#555}
    .tap{margin-top:26px;color:${c.primary};font-family:Georgia,serif}
    .foot{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #1b1b1b;padding-top:20px;font-family:Georgia,serif;font-size:26px;font-style:italic}
    .soc{background:#1b1b1b;color:#f6f1e7}`)}</style>
  <div class="w"><div class="mast">${logoTag(d)}<div class="ed">GURUGRAM EDITION<br>${esc(d.date)}</div></div>
    <div class="sec"><span>REAL ESTATE</span><b>${esc(story.label)}</b></div>
    <h1>${esc(title)}</h1>
    ${d.photo ? `<div class="ph">${photoTag(d)}</div>` : ""}
    <div class="cap">News credit: ${credit(d)}</div>
    <div class="tap">Tap the link to read the full news ${ARROW}</div></div>
  <div class="foot">Follow Property Master <div class="socials">${d.icons}</div></div>`;
}

// 6. Diagonal Split — photo top with a red diagonal cut
function t6(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff;color:${c.dark}}
    .ph{position:absolute;left:0;right:0;top:0;height:900px;clip-path:polygon(0 0,100% 0,100% 78%,0 100%)}
    .band{position:absolute;left:0;right:0;top:0;height:930px;background:${c.primary};clip-path:polygon(0 96.5%,100% 72%,100% 78%,0 100%)}
    .logobox{position:absolute;left:70px;top:200px;background:#fff;border-radius:20px;padding:14px 20px;box-shadow:0 10px 30px #0003}
    .logobox .logo{height:80px}
    .w{position:absolute;left:70px;right:70px;top:960px}
    .chip{display:inline-flex;align-items:center;gap:12px;color:${c.primary};font-weight:900;font-size:28px;letter-spacing:4px}
    h1{margin-top:16px;font-weight:850;line-height:1.08;letter-spacing:-1.5px;font-size:${size(title, 76, 56)}px}
    .credit{margin-top:28px;font-size:28px;color:${c.muted}}
    .credit b{color:${c.dark}}
    .tap{margin-top:12px;color:${c.primary}}
    .foot{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:28px;font-weight:800}
    .soc{background:${c.primary};color:#fff}`)}</style>
  <div class="ph">${photoOrPattern(d, c)}</div><div class="band"></div>
  <div class="logobox">${logoTag(d)}</div>
  <div class="w"><div class="chip">${TREND}${esc(story.label)} · GURUGRAM</div><h1>${esc(title)}</h1>
    <div class="credit">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="foot">Follow us <div class="socials">${d.icons}</div></div>`;
}

// 7. Highlight — first words highlighted with a red marker
function t7(d) {
  const { c, title, story } = d;
  const words = title.split(" ");
  const cut = Math.min(4, Math.max(2, Math.round(words.length / 4)));
  const hl = `<span class="hl">${esc(words.slice(0, cut).join(" "))}</span> ${esc(words.slice(cut).join(" "))}`;
  return `<style>${base(c, d.font, `
    body{background:#fff7f7;color:${c.dark}}
    .w{position:absolute;left:80px;right:80px;top:210px}
    .row{display:flex;justify-content:space-between;align-items:center}
    .chip{display:inline-flex;align-items:center;gap:10px;background:${c.dark};color:#fff;font-weight:800;font-size:24px;letter-spacing:3px;padding:12px 20px;border-radius:12px}
    .chip svg{color:${c.primary}}
    h1{margin-top:60px;font-weight:900;line-height:1.18;letter-spacing:-1.5px;font-size:${size(title, d.photo ? 74 : 90, 58)}px}
    .hl{background:linear-gradient(180deg,transparent 12%,${c.primary} 12%,${c.primary} 92%,transparent 92%);color:#fff;padding:0 10px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
    .ph{margin-top:44px;height:430px;border-radius:26px;overflow:hidden;transform:rotate(-1.5deg);border:10px solid #fff;box-shadow:0 18px 40px #0002}
    .credit{margin-top:40px;font-size:28px;color:${c.muted}}
    .credit b{color:${c.dark}}
    .tap{margin-top:12px;color:${c.primary}}
    .foot{position:absolute;left:80px;right:80px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:28px;font-weight:800}
    .soc{background:${c.primary};color:#fff}`)}</style>
  <div class="w"><div class="row">${logoTag(d)}<div class="chip">${TREND}${esc(story.label)}</div></div>
    <h1>${hl}</h1>
    ${d.photo ? `<div class="ph">${photoTag(d)}</div>` : ""}
    <div class="credit">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="foot">Gurugram Real Estate <div class="socials">${d.icons}</div></div>`;
}

// 8. Minimal — lots of white space, thin lines
function t8(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff;color:${c.dark}}
    .w{position:absolute;left:100px;right:100px;top:220px}
    .w .logo{height:90px}
    .lab{margin-top:90px;font-size:24px;font-weight:700;letter-spacing:6px;color:${c.primary}}
    h1{margin-top:22px;font-weight:700;line-height:1.14;letter-spacing:-1px;font-size:${size(title, d.photo ? 66 : 80, 52)}px}
    .ph{margin-top:50px;width:420px;height:420px;border-radius:50%;overflow:hidden}
    .hr{margin-top:50px;height:2px;background:#e4e6e8}
    .credit{margin-top:26px;font-size:26px;color:${c.muted}}
    .tap{margin-top:12px;color:${c.primary};font-size:26px}
    .foot{position:absolute;left:100px;right:100px;bottom:250px;display:flex;justify-content:flex-end}
    .soc{border:2px solid ${c.dark}22;color:${c.dark}}`)}</style>
  <div class="w">${logoTag(d)}
    <div class="lab">GURUGRAM · ${esc(story.label)}</div>
    <h1>${esc(title)}</h1>
    ${d.photo ? `<div class="ph">${photoTag(d)}</div>` : ""}
    <div class="hr"></div>
    <div class="credit">Source: ${credit(d)}</div>
    <div class="tap">Tap the link to read the full news ${ARROW}</div></div>
  <div class="foot"><div class="socials">${d.icons}</div></div>`;
}

// 9. Bold Red — red background, white tilted photo frame
function t9(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:linear-gradient(160deg,${c.primary} 0%,${c.primaryDark} 100%);color:#fff}
    .w{position:absolute;left:80px;right:80px;top:200px}
    .logobox{display:inline-block;background:#fff;border-radius:22px;padding:14px 20px}
    .logobox .logo{height:80px}
    .frame{margin:50px auto 0;width:860px;background:#fff;padding:18px 18px 70px;transform:rotate(-2deg);box-shadow:0 24px 50px #0004;position:relative}
    .frame .ph{height:440px;overflow:hidden}
    .frame .cap{position:absolute;left:24px;bottom:18px;color:${c.dark};font-weight:800;font-size:26px;letter-spacing:3px}
    .chip{margin-top:44px;display:inline-flex;align-items:center;gap:12px;background:#fff;color:${c.primary};font-weight:900;font-size:26px;letter-spacing:3px;padding:12px 22px;border-radius:12px}
    h1{margin-top:22px;font-weight:900;line-height:1.08;letter-spacing:-1.5px;font-size:${size(title, d.photo ? 68 : 88, 54)}px}
    .credit{margin-top:28px;font-size:27px;color:#ffffffcc}
    .credit b{color:#fff}
    .tap{margin-top:12px;color:#fff;text-decoration:underline}
    .foot{position:absolute;left:80px;right:80px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:28px;font-weight:800}
    .soc{background:#fff;color:${c.primary}}`)}</style>
  <div class="w"><div class="logobox">${logoTag(d)}</div>
    ${d.photo ? `<div class="frame"><div class="ph">${photoTag(d)}</div><div class="cap">GURUGRAM REAL ESTATE</div></div>` : ""}
    <div class="chip">${TREND}${esc(story.label)}</div><h1>${esc(title)}</h1>
    <div class="credit">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="foot">Follow us <div class="socials">${d.icons}</div></div>`;
}

// 10. Magazine Cover — full-screen photo, headline in a white box
function t10(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:${c.dark};color:${c.dark}}
    .ph{position:absolute;inset:0}
    .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#0008 0%,#0000 25%,#0000 50%,#000a 100%)}
    .top{position:absolute;left:70px;right:70px;top:200px;display:flex;justify-content:space-between;align-items:center}
    .logobox{background:#fff;border-radius:20px;padding:14px 20px}
    .logobox .logo{height:80px}
    .iss{color:#fff;font-weight:800;font-size:26px;letter-spacing:4px;text-align:right;line-height:1.4}
    .box{position:absolute;left:60px;right:60px;bottom:420px;background:#fff;border-radius:24px;padding:40px 44px;box-shadow:0 20px 60px #0006}
    .box:before{content:"";position:absolute;left:0;top:40px;bottom:40px;width:10px;background:${c.primary};border-radius:0 8px 8px 0}
    .chip{display:inline-flex;align-items:center;gap:12px;color:${c.primary};font-weight:900;font-size:26px;letter-spacing:4px}
    h1{margin-top:14px;font-weight:850;line-height:1.08;letter-spacing:-1.5px;font-size:${size(title, 70, 52)}px}
    .credit{margin-top:22px;font-size:25px;color:${c.muted}}
    .credit b{color:${c.dark}}
    .tap{position:absolute;left:70px;bottom:340px;color:#fff}
    .foot{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:flex-end}
    .soc{background:#fff;color:${c.primary}}`)}</style>
  <div class="ph">${photoOrPattern(d, c)}</div>
  <div class="top"><div class="logobox">${logoTag(d)}</div><div class="iss">GURUGRAM<br>REAL ESTATE</div></div>
  <div class="box"><div class="chip">${TREND}${esc(story.label)}</div><h1>${esc(title)}</h1><div class="credit">News credit: <b>${credit(d)}</b></div></div>
  <div class="tap">Tap the link to read the full news ${ARROW}</div>
  <div class="foot"><div class="socials">${d.icons}</div></div>`;
}

// 11. Light Blend — photo melts into white, logo on frosted glass
function t11(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff;color:${c.dark}}
    .ph{position:absolute;left:0;right:0;top:0;height:1180px}
    .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#ffffff00 0%,#ffffff00 45%,#ffffffcc 72%,#fff 92%)}
    .glow{position:absolute;left:-260px;bottom:-260px;width:700px;height:700px;border-radius:50%;background:radial-gradient(circle,${c.primary}14,transparent 65%)}
    .glass{position:absolute;left:70px;top:215px;background:#ffffffd9;backdrop-filter:blur(14px);border:2px solid #ffffff;border-radius:26px;padding:18px 26px;box-shadow:0 14px 40px #0002}
    .glass .logo{height:86px}
    .loc{position:absolute;right:70px;top:240px;background:#ffffffd9;backdrop-filter:blur(14px);border-radius:99px;padding:14px 24px;font-weight:800;font-size:23px;letter-spacing:3px;color:${c.dark};display:flex;align-items:center;gap:10px;box-shadow:0 10px 30px #0002}
    .loc i{width:14px;height:14px;border-radius:50%;background:${c.primary};box-shadow:0 0 0 6px ${c.primary}33}
    .w{position:absolute;left:70px;right:70px;top:${d.photo ? 860 : 520}px}
    .chip{display:inline-flex;align-items:center;gap:12px;background:${c.primary};color:#fff;font-weight:800;font-size:25px;letter-spacing:3px;padding:12px 22px;border-radius:99px;box-shadow:0 10px 24px ${c.primary}55}
    h1{margin-top:24px;font-weight:850;line-height:1.08;letter-spacing:-1.8px;font-size:${size(title, 84, 60)}px}
    .credit{margin-top:30px;display:flex;align-items:center;gap:18px;font-size:27px;color:${c.muted}}
    .credit .bar{width:8px;align-self:stretch;border-radius:6px;background:linear-gradient(${c.primary},${c.primaryDark})}
    .credit b{color:${c.dark}}
    .tap{margin-top:8px;color:${c.primary}}
    .foot{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:space-between;align-items:center;font-size:27px;font-weight:800}
    .soc{background:#fff;color:${c.primary};box-shadow:0 6px 18px #0000001f}`)}</style>
  <div class="ph">${d.photo ? photoTag(d) : ""}</div><div class="glow"></div>
  <div class="glass">${logoTag(d)}</div>
  <div class="loc"><i></i>GURUGRAM</div>
  <div class="w"><div class="chip">${TREND}${esc(story.label)}</div><h1>${esc(title)}</h1>
    <div class="credit"><div class="bar"></div><div>News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div></div>
  <div class="foot">Follow Property Master <div class="socials">${d.icons}</div></div>`;
}

// 12. Light Blend Centered — logo hangs as a tab from the top, centered text
function t12(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff8f6;color:${c.dark};text-align:center}
    .ph{position:absolute;left:0;right:0;top:0;height:1150px}
    .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#fff8f600 0%,#fff8f600 42%,#fff8f6d9 70%,#fff8f6 90%)}
    .tab{position:absolute;left:50%;transform:translateX(-50%);top:0;padding:205px 40px 26px;background:#fff;border-radius:0 0 34px 34px;box-shadow:0 16px 40px #0000002a}
    .tab .logo{height:92px;margin:0 auto}
    .tab:after{content:"";position:absolute;left:40px;right:40px;bottom:0;height:8px;border-radius:8px 8px 0 0;background:${c.primary}}
    .w{position:absolute;left:80px;right:80px;top:${d.photo ? 850 : 560}px;display:flex;flex-direction:column;align-items:center}
    .chip{display:inline-flex;align-items:center;gap:12px;color:${c.primary};font-weight:900;font-size:26px;letter-spacing:5px}
    h1{margin-top:20px;font-weight:850;line-height:1.1;letter-spacing:-1.5px;font-size:${size(title, 82, 58)}px}
    .dots{margin:30px 0 22px;display:flex;gap:10px}
    .dots i{width:14px;height:14px;border-radius:50%;background:${c.primary}} .dots i:nth-child(2){width:60px;border-radius:8px}
    .credit{font-size:27px;color:${c.muted}} .credit b{color:${c.dark}}
    .tap{margin-top:10px;color:${c.primary}}
    .foot{position:absolute;left:0;right:0;bottom:250px;display:flex;justify-content:center}
    .soc{background:${c.primary};color:#fff;box-shadow:0 8px 20px ${c.primary}44}`)}</style>
  <div class="ph">${d.photo ? photoTag(d) : ""}</div>
  <div class="tab">${logoTag(d)}</div>
  <div class="w"><div class="chip">${TREND}${esc(story.label)} · GURUGRAM</div><h1>${esc(title)}</h1>
    <div class="dots"><i></i><i></i><i></i></div>
    <div class="credit">News credit: <b>${credit(d)}</b></div><div class="tap">Tap the link to read the full news ${ARROW}</div></div>
  <div class="foot"><div class="socials">${d.icons}</div></div>`;
}

// 13. Light Blend Ribbon — red ribbon across the blend, logo as sign-off at the bottom
function t13(d) {
  const { c, title, story } = d;
  return `<style>${base(c, d.font, `
    body{background:#fff;color:${c.dark}}
    .ph{position:absolute;left:0;right:0;top:0;height:1120px}
    .ph img{filter:saturate(1.05) brightness(1.05)}
    .ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#ffffff59 0%,#ffffff00 20%,#ffffff00 50%,#ffffffd9 75%,#fff 93%)}
    .rib{position:absolute;left:-60px;right:-60px;top:${d.photo ? 690 : 420}px;transform:rotate(-4deg);background:linear-gradient(90deg,${c.primary},${c.primaryDark});color:#fff;font-weight:900;font-size:30px;letter-spacing:8px;padding:20px 0;text-align:center;box-shadow:0 14px 30px ${c.primary}55;white-space:nowrap;overflow:hidden}
    .lab{position:absolute;left:70px;top:230px;background:#fff;border-radius:16px;padding:12px 20px;font-weight:800;font-size:24px;letter-spacing:3px;display:inline-flex;align-items:center;gap:10px;white-space:nowrap;box-shadow:0 8px 24px #0002}
    .lab svg{color:${c.primary}}
    .w{position:absolute;left:70px;right:70px;top:${d.photo ? 880 : 600}px}
    h1{font-weight:850;line-height:1.08;letter-spacing:-1.8px;font-size:${size(title, 84, 60)}px}
    .credit{margin-top:28px;font-size:27px;color:${c.muted}} .credit b{color:${c.dark}}
    .tap{margin-top:8px;color:${c.primary}}
    .sign{position:absolute;left:70px;right:70px;bottom:250px;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #eceef0;padding-top:26px}
    .sign .logo{height:82px}
    .soc{background:#f4f5f6;color:${c.primary}}
    .soc svg{width:30px;height:30px}
    .soc{width:54px;height:54px}`)}</style>
  <div class="ph">${d.photo ? photoTag(d) : ""}</div>
  <div class="rib">GURUGRAM REAL ESTATE • GOOD NEWS • GURUGRAM REAL ESTATE • GOOD NEWS</div>
  <div class="lab">${TREND}${esc(story.label)}</div>
  <div class="w"><h1>${esc(title)}</h1>
    <div class="credit">News credit: <b>${credit(d)}</b><br><span class="tap">Tap the link to read the full news ${ARROW}</span></div></div>
  <div class="sign">${logoTag(d)}<div class="socials">${d.icons}</div></div>`;
}

// Brand skyline drawing used when a story has no usable news photo.
function skyline(c) {
  const b = [[0,520,90],[95,430,70],[170,600,110],[285,380,60],[350,700,95],[450,480,80],[535,820,120],[660,560,75],[740,660,100],[845,450,70],[920,580,90],[1015,400,65]];
  const bars = b.map(([x, h, w]) => {
    const y = 1000 - h;
    let win = "";
    for (let wy = y + 30; wy < 980; wy += 46) for (let wx = x + 14; wx < x + w - 18; wx += 26) win += `<rect x="${wx}" y="${wy}" width="10" height="16" rx="2" fill="${c.primary}" opacity=".12"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="url(#bg)"/>${win}`;
  }).join("");
  return `<svg viewBox="0 0 1080 1000" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.primary}" stop-opacity=".15"/><stop offset="1" stop-color="${c.primary}" stop-opacity=".04"/></linearGradient></defs>
    ${bars}</svg>`;
}

// 14. Light Blend Edition — newspaper masthead, photo blend, full headline,
// a few lines of the article and a Read more button (left aligned).
// Built as one vertical flow so spacing stays even for short and long stories.
function t14(d) {
  const { c, story } = d;
  const title = String(story.title || "").replace(/\s+/g, " ").trim();
  const excerpt = String(story.excerpt || (story.description !== story.title ? story.description : "") || "").replace(/\s+/g, " ").trim();
  const n = title.length;
  const fs = n <= 60 ? 72 : n <= 90 ? 64 : n <= 120 ? 57 : n <= 160 ? 51 : 46;
  const ex = excerpt.length > 220 ? 28 : 30;
  const paper = "#fbf6ee";
  const serif = "Georgia,'Times New Roman',serif";
  // Header date = the article's own publish date (falls back to today).
  const published = new Date(d.story.date || "");
  const now = Number.isNaN(published.getTime()) ? new Date() : published;
  const weekday = now.toLocaleDateString("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" });
  const today = now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return `<style>${base(c, d.font, `
    body{background:${paper};color:${c.dark};display:flex;flex-direction:column;padding:0 72px 64px;height:1920px;overflow:hidden}
    /* thin brand-red lines across the very top and bottom edges */
    body:before,body:after{content:"";position:absolute;left:0;right:0;height:10px;background:${c.primary};z-index:10}
    body:before{top:0} body:after{bottom:0}
    /* masthead (headerStyle 1, 2 or 3 in brand.json) */
    .mast{margin:0 -72px;padding:56px 72px 30px;background:${paper};position:relative;z-index:2;text-align:center}
    .mast .logo{height:124px;margin:0 auto}
    .ed{font-family:${serif};font-size:22px;letter-spacing:4px;text-transform:uppercase;color:${c.dark}}
    .ed b{color:${c.primary};font-weight:700}
    .h1 .ed{margin-top:22px;display:flex;align-items:center;justify-content:center;gap:18px}
    .h1 .ed i{width:56px;height:3px;background:${c.primary};border-radius:3px}
    .h2{padding-top:48px}
    .h2 .ed{display:flex;justify-content:space-between;margin-bottom:26px}
    .h2:after{content:"";position:absolute;left:72px;right:72px;bottom:0;height:2px;background:linear-gradient(90deg,${c.primary} 0 120px,${c.dark}22 120px)}
    .h3{border-top:12px solid ${c.primary};padding-top:44px}
    .h3 .ed{margin-top:20px}
    .h3 .ed span{display:inline-block;padding:8px 22px;border:2px solid ${c.dark}1f;border-radius:99px}
    .h4{display:flex;justify-content:space-between;align-items:center;text-align:left;padding-top:60px}
    .h4 .logo{margin:0;height:112px}
    .h4 .ed{text-align:right;line-height:1.6;font-size:21px;border-left:3px solid ${c.primary};padding-left:22px}
    .h4 .ed b{display:block}
    .h5{padding-top:60px;overflow:hidden}
    .h5 .wm{position:absolute;left:0;right:0;top:52px;text-align:center;font-family:${serif};font-weight:700;font-size:150px;letter-spacing:4px;color:${c.primary}0d;white-space:nowrap;line-height:1}
    .h5 .logo,.h5 .ed{position:relative}
    .h5 .ed{margin-top:20px;font-size:20px;letter-spacing:8px}
    .h6{padding-bottom:0}
    .h6 .rib{display:inline-flex;align-items:center;gap:14px;margin-top:24px;background:${c.primary};color:#fff;font-family:${serif};font-size:21px;letter-spacing:4px;text-transform:uppercase;padding:14px 34px 16px;border-radius:0 0 18px 18px;box-shadow:0 10px 22px ${c.primary}44}
    .h6 .rib b{font-weight:700}
    .h7{position:absolute;left:72px;right:72px;top:56px;margin:0;padding:26px 34px;border-radius:30px;background:#ffffffd0;backdrop-filter:blur(16px);box-shadow:0 18px 44px #0000002e;display:flex;justify-content:space-between;align-items:center;text-align:left;z-index:4}
    .h7 .logo{margin:0;height:96px}
    .h7 .ed{text-align:right;line-height:1.6;font-size:20px}
    .h7 .ed b{display:block}
    .h7 ~ .stage .ph:before{display:none}
    /* photo + story */
    .stage{flex:1;position:relative;display:flex;flex-direction:column;justify-content:${d.photo ? "flex-start" : "flex-end"};margin:0 -72px;padding:0 72px}
    .ph{position:relative;flex:1;min-height:0;margin:0 -72px;overflow:hidden;z-index:0}
    .ph:before{content:"";position:absolute;inset:0 0 auto 0;height:140px;background:linear-gradient(180deg,${paper},${paper}00);z-index:3}
    /* photo: full width, whole picture (never cropped), right under the header,
       top and bottom fading into the page colour */
    .ph.photo{flex:0 0 auto}
    .ph .full{position:relative;z-index:2}
    .ph .full img{width:100%!important;height:auto!important;object-fit:contain!important;display:block}
    .ph.photo:after{content:"";position:absolute;left:0;right:0;bottom:0;height:42%;z-index:3;background:linear-gradient(180deg,${paper}00,${paper}cc 65%,${paper})}
    .ph.photo:before{height:90px}
    /* small photo framed on its own blurred copy: only the blurred edge fades, the sharp photo stays fully visible */
    .ph.photo.framed:after{height:14%}
    .ph.photo.framed:before{height:50px}
    .story{position:relative;z-index:4;padding-top:${d.photo ? 0 : 24}px;margin-top:${d.photo ? -70 : 0}px}
    .art{background:radial-gradient(700px 520px at 75% 30%, ${c.primary}14, transparent 70%), radial-gradient(600px 500px at 10% 80%, ${c.primary}0d, transparent 70%)}
    .art svg{position:absolute;left:0;right:0;bottom:40px;width:100%;height:58%}
    .art .word{position:absolute;left:0;right:0;top:12%;text-align:center;font-family:${serif};font-size:150px;font-weight:700;letter-spacing:6px;color:${c.primary}1a}
    .story:before{content:"";position:absolute;left:-72px;right:-72px;top:-110px;bottom:0;z-index:-1;
      background:linear-gradient(180deg,${paper}00 0px,${paper}e6 80px,${paper} 110px)}
    .chip{display:inline-flex;align-items:center;gap:12px;color:${c.primary};font-weight:900;font-size:24px;letter-spacing:5px}
    .chip svg{width:28px;height:28px}
    h1{margin-top:16px;font-weight:850;line-height:1.1;letter-spacing:-1.2px;font-size:${fs}px}
    .rule{margin:28px 0 24px;display:flex;gap:10px}
    .rule i{width:14px;height:14px;border-radius:50%;background:${c.primary}} .rule i:first-child{width:60px;border-radius:8px}
    .ex{font-family:${serif};font-size:${ex}px;line-height:1.5;color:#3d4449}
    .row{margin-top:40px;display:flex;align-items:center;gap:28px}
    .btn{display:inline-flex;flex-shrink:0;white-space:nowrap;align-items:center;gap:14px;background:${c.primary};color:#fff;font-weight:800;font-size:30px;padding:20px 36px;border-radius:99px;box-shadow:0 12px 26px ${c.primary}55}
    .btn svg{width:30px;height:30px}
    .credit{font-size:23px;line-height:1.35;color:${c.muted}} .credit b{display:block;color:${c.dark};font-size:26px}
    .qr{margin-left:auto;display:flex;flex-direction:column;align-items:center;gap:6px;background:#fff;border-radius:18px;padding:10px 10px 12px;box-shadow:0 8px 22px #0000001a}
    .qr svg{width:152px;height:152px;display:block}
    .qr span{font-size:15px;font-weight:800;line-height:1.2;text-align:center;color:${c.primary};text-transform:uppercase;letter-spacing:1px}
    /* footer */
    .foot{margin-top:52px;padding-top:40px;border-top:2px solid ${c.dark}1f;display:flex;justify-content:center}
    .socials{gap:22px}
    .soc{background:${c.primary};color:#fff;width:66px;height:66px;box-shadow:0 8px 20px ${c.primary}40}
    .soc svg{width:36px;height:36px}`)}</style>
  ${(() => {
    const hs = Number(d.brand.headerStyle || 1);
    const day = `${esc(weekday)}, ${esc(today)}`;
    if (hs === 2) return `<div class="mast h2"><div class="ed"><b>Gurugram Edition</b><span>${day}</span></div>${logoTag(d)}</div>`;
    if (hs === 4) return `<div class="mast h4">${logoTag(d)}<div class="ed"><b>Gurugram Edition</b>${day}</div></div>`;
    if (hs === 5) return `<div class="mast h5"><div class="wm">GURUGRAM</div>${logoTag(d)}<div class="ed"><b>Gurugram Edition</b> · ${day}</div></div>`;
    if (hs === 6) return `<div class="mast h6">${logoTag(d)}<div><span class="rib"><b>Gurugram Edition</b> · ${day}</span></div></div>`;
    if (hs === 7) return `<div class="mast h7">${logoTag(d)}<div class="ed"><b>Gurugram Edition</b>${day}</div></div>`;
    if (hs === 3) return `<div class="mast h3">${logoTag(d)}<div class="ed"><span><b>Gurugram Edition</b> · ${day}</span></div></div>`;
    return `<div class="mast h1">${logoTag(d)}<div class="ed"><i></i><span><b>Gurugram Edition</b> · ${day}</span><i></i></div></div>`;
  })()}
  <div class="stage">
    ${d.photo ? `<div class="ph photo${d.framed ? " framed" : ""}"><div class="full">${photoTag(d)}</div></div>` : `<div class="ph art">${skyline(c)}<div class="word">Gurugram</div></div>`}
    <div class="story">
      <div class="chip">${TREND}${esc(story.label)}</div>
      <h1>${esc(title)}</h1>
      <div class="rule"><i></i><i></i><i></i></div>
      ${excerpt ? `<div class="ex">${esc(excerpt)}</div>` : ""}
      <div class="row">
        <a class="btn" href="${esc(story.link || "#")}">Read more <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <div class="credit">News credit${d.date ? ` · ${esc(d.date)}` : ""}<b>${esc(story.source || "Original source")}</b></div>
        ${d.qr ? `<a class="qr" href="${esc(story.homeUrl || story.pageUrl)}">${d.qr}<span>Scan for<br>more news</span></a>` : ""}
      </div>
    </div>
  </div>
  <div class="foot"><div class="socials">${d.icons}</div></div>
  <script>
    // Fill free space WITHOUT cropping the photo: the whole photo always shows.
    // Free space is used by enlarging the headline and article text a little,
    // then any remainder is spread evenly between the parts of the story.
    window.fitPhoto = () => {
      const stage = document.querySelector(".stage"), story = document.querySelector(".story");
      if (!stage || !story) return;
      const h1 = story.querySelector("h1"), ex = story.querySelector(".ex");
      const gap = () => stage.getBoundingClientRect().bottom - story.getBoundingClientRect().bottom;
      const size = (el) => parseFloat(getComputedStyle(el).fontSize);
      for (let i = 0; i < 40 && gap() > 12 && size(h1) < 92; i++) h1.style.fontSize = (size(h1) + 2) + "px";
      for (let i = 0; i < 10 && ex && gap() > 12 && size(ex) < 36; i++) ex.style.fontSize = (size(ex) + 1) + "px";
      // Never let the text push the footer icons off the bottom of the image.
      const foot = document.querySelector(".foot");
      const overflow = () => (foot ? foot.getBoundingClientRect().bottom + 64 : 0) - 1920;
      while ((gap() < 0 || overflow() > 0) && size(h1) > 40) h1.style.fontSize = (size(h1) - 2) + "px";
      while (overflow() > 0 && ex && size(ex) > 22) ex.style.fontSize = (size(ex) - 1) + "px";
      const left = gap();
      if (left > 12) {
        const parts = [story.querySelector(".rule"), ex, story.querySelector(".row")].filter(Boolean);
        for (const el of parts) el.style.marginTop = (parseFloat(getComputedStyle(el).marginTop) + left / (parts.length + 1)) + "px";
      }
    };
  </script>`;
}

const TEMPLATES = { 1: t1, 2: t2, 3: t3, 4: t4, 5: t5, 6: t6, 7: t7, 8: t8, 9: t9, 10: t10, 11: t11, 12: t12, 13: t13, 14: t14 };

export function renderTemplate(number, data) {
  const fn = TEMPLATES[Number(number)] || t1;
  return `<!doctype html><html><head><meta charset="utf-8"></head><body>${fn(data)}</body></html>`;
}
