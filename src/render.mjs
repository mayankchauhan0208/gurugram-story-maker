// Renders 1080x1920 story/status images (Instagram story + WhatsApp status).
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { renderTemplate, TEMPLATE_NAMES } from "./templates.mjs";
import { qrSvg } from "./qr.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function shorten(text = "", max) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

function headlineSize(title) {
  const n = title.length;
  if (n <= 60) return 86;
  if (n <= 90) return 76;
  if (n <= 120) return 66;
  return 58;
}

function formatDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

// "hindustantimes.com/cities/gurugram-news/…" — readable link shown on the image.
function displayLink(url = "") {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const p = u.pathname.replace(/\/$/, "");
    const full = `${host}${p}`;
    return full.length > 48 ? `${full.slice(0, 46)}…` : full;
  } catch {
    return "";
  }
}

async function logoDataUrl(brand) {
  const file = path.join(root, brand.logo || "");
  if (!brand.logo || !existsSync(file)) return "";
  const ext = path.extname(file).slice(1).toLowerCase().replace("jpg", "jpeg").replace("svg", "svg+xml");
  return `data:image/${ext};base64,${(await fs.readFile(file)).toString("base64")}`;
}

const ICONS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>',
  facebook: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8a0 0 0 0 1 0 0z"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z" fill="currentColor"/>',
  x: '<path d="M4 4l16 16M20 4L4 20"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'
};

function socialRow(brand) {
  const items = (brand.socials || []).filter((s) => s && s.url);
  return items.map((s) => `<a class="soc" href="${esc(s.url)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[s.type] || ICONS.website}</svg></a>`).join("");
}

function caption(story, brand) {
  const tags = ["#Gurugram", "#GurugramRealEstate", "#Gurgaon", "#RealEstate", "#PropertyNews", "#PropertyMaster", "#NCRRealEstate"];
  const socials = (brand.socials || []).filter((s) => s.url).map((s) => `${({ instagram: "Instagram", youtube: "YouTube", website: "Website", linkedin: "LinkedIn", facebook: "Facebook", whatsapp: "WhatsApp", x: "X" })[s.type] || s.type}: ${s.url}`);
  return [
    story.title,
    "",
    story.description && story.description !== story.title ? story.description : "",
    "",
    `News credit: ${story.source || "original source"}`,
    `Read the full article: ${story.link}`,
    story.pageUrl ? `Story page: ${story.pageUrl}` : "",
    "",
    `Follow ${brand.brandName} for daily Gurugram property updates:`,
    ...socials,
    "",
    tags.join(" ")
  ].filter((line, i, all) => !(line === "" && all[i - 1] === "")).join("\n").trim();
}

// News sites often give a small thumbnail; ask for a big version where the
// address format allows it (ET/Times images, WordPress, Jagran and similar).
function biggerPhotoUrl(url) {
  if (/bing\.(com|net)\/th/i.test(url)) return url; // Bing pads to the requested box: keep its real photo
  return url
    .replace(/width-\d+,height-\d+/i, "width-1200,height-900")
    .replace(/([?&])(w|width)=\d+/i, "$1$2=1200").replace(/([?&])(h|height)=\d+/i, "$1$2=900")
    .replace(/-\d{2,4}x\d{2,4}(\.(jpe?g|png|webp))/i, "$1")
    .replace(/_(s|m|t|thumb)(\.(jpe?g|png|webp))$/i, "$2");
}

// Some news sites refuse photos loaded from other pages (hotlink protection),
// so download the photo like a normal browser visit and embed it directly.
async function downloadPhoto(url, articleUrl) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(20000),
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36",
        accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        referer: articleUrl || new URL(url).origin + "/"
      }
    });
    const type = (res.headers.get("content-type") || "").split(";")[0];
    if (!res.ok || !type.startsWith("image/")) return url;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000 || buf.length > 12e6) return url;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return url;
  }
}

// The article's own photo, made story-ready:
//  1. plain white/black padding around the photo is trimmed off;
//  2. a good-size photo (1000 px+ wide) is used edge to edge;
//  3. a small photo is NOT stretched: it is placed sharp, at up to 1.6x its
//     real size, in the centre of a full-width 1080 px frame filled with a
//     blurred, softened copy of itself.
// Also saved as a JPG file for the website thumbnail and story page.
let lastFramed = false;
export async function enhancePhoto(dataUrl, file) {
  lastFramed = false;
  if (!dataUrl.startsWith("data:")) return dataUrl;
  try {
    const { default: sharp } = await import("sharp");
    let input = await sharp(Buffer.from(dataUrl.split(",")[1], "base64")).rotate().toBuffer();
    let meta = await sharp(input).metadata();

    // 1. trim uniform borders (only if the border is near-white or near-black)
    try {
      const { data, info } = await sharp(input).trim({ threshold: 18 }).toBuffer({ resolveWithObject: true });
      // the border must be plain: an edge strip with (almost) no variation
      const stripBuf = await sharp(input).extract({ left: 0, top: 0, width: meta.width, height: Math.min(6, meta.height) }).png().toBuffer();
      const strip = await sharp(stripBuf).stats();
      const plainBorder = strip.channels.slice(0, 3).every((ch) => ch.stdev < 10);
      if (plainBorder && info.width >= 120 && info.height >= 80 && (info.width < meta.width - 8 || info.height < meta.height - 8)) {
        console.log(`  photo border trimmed ${meta.width}x${meta.height} -> ${info.width}x${info.height}`);
        // shave 3 px so no faint line of the old border is left on the edges
        input = info.width > 40 && info.height > 40
          ? await sharp(data).extract({ left: 3, top: 3, width: info.width - 6, height: info.height - 6 }).toBuffer()
          : data;
        meta = await sharp(input).metadata();
      }
    } catch { /* keep as is */ }

    let out;
    if ((meta.width || 0) >= 1000) {
      // 2. good size: edge to edge
      let img = sharp(input);
      if (meta.width < 1080) img = img.resize({ width: 1080, kernel: "lanczos3" }).sharpen({ sigma: 0.6 });
      else if (meta.width > 1600) img = img.resize({ width: 1600, kernel: "lanczos3" });
      out = await img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    } else {
      // 3. small photo: the photo, enlarged and sharp, with rounded corners and a soft shadow on a
      //    page-coloured wash of its own blurred copy (no dark band, no empty space)
      const W = 1080, PAPER = { r: 251, g: 246, b: 238 };
      const aspect = meta.width / meta.height;
      const H = Math.round(Math.min(900, Math.max(740, (W - 160) / aspect + 280)));
      const B = 0, R = 22; // no border, rounded corners
      const scale = Math.min(2.0, (W - 160 - 2 * B) / meta.width, (H - 280 - 2 * B) / meta.height);
      const fw = Math.round(meta.width * scale), fh = Math.round(meta.height * scale);
      const cw = fw + 2 * B, ch = fh + 2 * B;
      const blurred = await sharp(input).resize(Math.round(W / 4), Math.round(H / 4), { fit: "cover" }).blur(11)
        .resize(W, H, { kernel: "cubic" }).modulate({ saturation: 1.1 }).toBuffer();
      // wash: paper colour over the blur, stronger at the top so it melts into the header
      const wash = Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="rgb(${PAPER.r},${PAPER.g},${PAPER.b})" stop-opacity="1"/>
        <stop offset="0.12" stop-color="rgb(${PAPER.r},${PAPER.g},${PAPER.b})" stop-opacity="0.5"/>
        <stop offset="1" stop-color="rgb(${PAPER.r},${PAPER.g},${PAPER.b})" stop-opacity="0.45"/></linearGradient></defs>
        <rect width="${W}" height="${H}" fill="url(#g)"/></svg>`);
      const background = await sharp(blurred).composite([{ input: wash }]).toBuffer();
      const front = await sharp(input).resize(fw, fh, { kernel: "lanczos3" }).sharpen({ sigma: scale > 1.3 ? 0.9 : 0.6 }).toBuffer();
      const card = await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } })
        .composite([{ input: front, left: B, top: B }]).png().toBuffer();
      const mask = Buffer.from(`<svg width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="${R}" fill="#fff"/></svg>`);
      const rounded = await sharp(card).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
      const P = 50;
      const shadow = await sharp({ create: { width: cw + 2 * P, height: ch + 2 * P, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: Buffer.from(`<svg width="${cw + 2 * P}" height="${ch + 2 * P}"><rect x="${P}" y="${P + 14}" width="${cw}" height="${ch}" rx="${R}" fill="#3a2a1a" fill-opacity="0.26"/></svg>`) }])
        .blur(26).png().toBuffer();
      const left = Math.round((W - cw) / 2), top = 64;
      out = await sharp(background)
        .composite([{ input: shadow, left: left - P, top: top - P }, { input: rounded, left, top }])
        .jpeg({ quality: 92, mozjpeg: true }).toBuffer();
      console.log(`  small photo ${meta.width}x${meta.height}: placed sharp on a blurred background (${W}x${H})`);
      if (file) await fs.writeFile(`${file}.upscaled`, "1");
      lastFramed = true;
    }
    if (file) await fs.writeFile(file, out);
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch (e) {
    console.log(`  photo kept as is (${e.message.slice(0, 80)})`);
    return dataUrl;
  }
}

// 1200x630 link-preview card (what WhatsApp/Instagram/Telegram show when the
// share link is pasted): news photo, Property Master logo, headline, source.
function cardHtml(story, brand, logo, photo) {
  const c = brand.colors;
  const t = String(story.title || "").replace(/\s+/g, " ").trim();
  const fs = t.length <= 70 ? 54 : t.length <= 110 ? 46 : 40;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:${brand.fontFamily};background:${c.dark}}
  .ph{position:absolute;inset:0;background:${photo ? `url('${photo}') center/cover` : `linear-gradient(135deg,${c.dark},#3a1013)`}}
  .shade{position:absolute;inset:0;background:linear-gradient(180deg,#0000 0%,#0000 30%,#000c 78%,#000e 100%)}
  .logo{position:absolute;left:36px;top:30px;background:#fff;border-radius:18px;padding:12px 18px;box-shadow:0 8px 24px #0005}
  .logo img{height:62px;display:block}
  .tag{position:absolute;right:36px;top:44px;background:${c.primary};color:#fff;font-weight:800;font-size:20px;letter-spacing:3px;padding:10px 18px;border-radius:99px}
  .txt{position:absolute;left:40px;right:40px;bottom:92px;color:#fff}
  h1{font-size:${fs}px;line-height:1.1;font-weight:850;letter-spacing:-1px;text-shadow:0 2px 12px #0008}
  .bar{position:absolute;left:0;right:0;bottom:0;height:70px;background:${c.primary};display:flex;align-items:center;justify-content:space-between;padding:0 40px;color:#fff;font-size:24px;font-weight:700}
  .bar b{font-weight:900}
  </style></head><body>
  <div class="ph"></div><div class="shade"></div>
  <div class="logo">${logo ? `<img src="${logo}">` : `<b style="font-size:34px;color:${c.primary}">${brand.brandName}</b>`}</div>
  <div class="tag">GURUGRAM REAL ESTATE</div>
  <div class="txt"><h1>${t.replace(/[&<>]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[x]))}</h1></div>
  <div class="bar"><span>Read full news →</span><span>News credit: <b>${String(story.source || "").replace(/[&<>]/g, "")}</b></span></div>
  </body></html>`;
}

async function writeLinkedPdf(pngPath, pdfPath, links) {
  const { PDFDocument, PDFName, PDFString } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const png = await pdf.embedPng(await fs.readFile(pngPath));
  const W = 1080, H = 1920;
  const pdfPage = pdf.addPage([W, H]);
  pdfPage.drawImage(png, { x: 0, y: 0, width: W, height: H });
  const annots = links.map((l) => pdf.context.register(pdf.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: [l.x - 6, H - (l.y + l.h) - 6, l.x + l.w + 6, H - l.y + 6], // PDF y-axis starts at the bottom
    Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(l.url) }
  })));
  if (annots.length) pdfPage.node.set(PDFName.of("Annots"), pdf.context.obj(annots));
  pdf.setTitle("Property Master story");
  await fs.writeFile(pdfPath, await pdf.save());
}

export async function renderStories(stories, outDir) {
  const brand = JSON.parse(await fs.readFile(path.join(root, "config/brand.json"), "utf8"));
  if (process.env.HEADER_STYLE) brand.headerStyle = Number(process.env.HEADER_STYLE);
  const logo = await logoDataUrl(brand);
  await fs.mkdir(outDir, { recursive: true });
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const files = [];
  const made = [];
  try {
    const templates = process.env.TEMPLATES
      ? process.env.TEMPLATES.split(",").map(Number)
      : process.env.ALL_TEMPLATES === "true"
      ? Object.keys(TEMPLATE_NAMES).map(Number)
      : [Number(process.env.TEMPLATE || brand.template || 1)];
    const html = (story, photo, t) => renderTemplate(t, {
      framed: Boolean(photo) && lastFramed,
      c: brand.colors, font: brand.fontFamily, brand, logo, photo, story,
      title: shorten(story.title, 120), date: formatDate(story.date), icons: socialRow(brand),
      // QR on the story image opens the Property Master news homepage
      qr: (story.homeUrl || story.pageUrl) ? qrSvg(story.homeUrl || story.pageUrl, { dark: brand.colors.dark }) : ""
    });
    for (const [i, story] of stories.entries()) for (const t of templates) {
      const slug = story.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 50).replace(/-+$/, "");
      const base = path.join(outDir, templates.length > 1
        ? `format-${String(t).padStart(2, "0")}-${TEMPLATE_NAMES[t].toLowerCase().replace(/ /g, "-")}-${String(i + 1).padStart(2, "0")}`
        : `${String(i + 1).padStart(2, "0")}-${slug}`);
      const original = brand.useArticleImage !== false && /^https?:/.test(story.image || "") ? story.image : "";
      // Try a large version of the photo first, then the original address.
      const candidates = original ? [...new Set([biggerPhotoUrl(original), original])] : [];
      let photo = "";
      for (const candidate of candidates) {
        const data = await downloadPhoto(candidate, story.link);
        await page.setContent(`<img id="t" src="${data.replace(/"/g, "%22")}">`, { waitUntil: "load", timeout: 30000 }).catch(() => {});
        const size = await page.evaluate(() => { const i = document.getElementById("t"); return i && i.complete ? [i.naturalWidth, i.naturalHeight] : [0, 0]; }).catch(() => [0, 0]);
        if (size[0] >= 400 && size[1] >= 220) { photo = await enhancePhoto(data, `${base}-photo.jpg`); break; }
        console.log(`  photo too small or not loading (${size[0]}x${size[1]}): ${candidate.slice(0, 120)}`);
      }
      if (brand.requireImage && !photo) {
        console.log(`  skipped (no news photo): ${story.title.slice(0, 70)}`);
        continue;
      }
      await page.setContent(html(story, photo, t), { waitUntil: "load", timeout: 30000 }).catch(() => {});
      if (photo) {
        // Use the news photo only if it really loaded and is big enough; otherwise make the plain design.
        const ok = await page.waitForFunction(() => {
          const img = document.getElementById("ph");
          return img && img.complete;
        }, null, { timeout: 15000 }).then(() => page.evaluate(() => {
          const img = document.getElementById("ph");
          return img.naturalWidth >= 400 && img.naturalHeight >= 220;
        })).catch(() => false);
        if (!ok && brand.requireImage) {
          console.log(`  skipped (photo did not load or too small): ${story.title.slice(0, 70)}\n      photo: ${String(story.image).slice(0, 160)}`);
          continue;
        }
        if (!ok) {
          console.log(`  (no usable photo for: ${story.title.slice(0, 60)})`);
          await page.setContent(html(story, "", t), { waitUntil: "load" });
        }
      }
      await page.evaluate(() => window.fitPhoto && window.fitPhoto()).catch(() => {});
      await page.screenshot({ path: `${base}.png`, type: "png" });
      if (brand.makePdf !== false && templates.length === 1) {
        // Pixel-exact PDF: the story image itself is the page, with invisible
        // clickable areas placed exactly over "Read more" and the social icons.
        const links = await page.evaluate(() => [...document.querySelectorAll("a[href]")]
          .filter((a) => /^https?:/.test(a.href))
          .map((a) => { const r = a.getBoundingClientRect(); return { url: a.href, x: r.left, y: r.top, w: r.width, h: r.height }; })
          .filter((l) => l.w > 0 && l.h > 0));
        await writeLinkedPdf(`${base}.png`, `${base}.pdf`, links);
      }
      // Link-preview card for the share link
      await page.setViewportSize({ width: 1200, height: 630 });
      await page.setContent(cardHtml(story, brand, logo, photo), { waitUntil: "load", timeout: 30000 }).catch(() => {});
      await page.screenshot({ path: `${base}-card.jpg`, type: "jpeg", quality: 88 });
      await page.setViewportSize({ width: 1080, height: 1920 });
      await fs.writeFile(`${base}.txt`, caption(story, brand));
      files.push(`${base}.png`);
      made.push(story);
    }
  } finally {
    await browser.close();
  }
  return { files, stories: made };
}
