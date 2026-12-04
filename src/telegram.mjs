// Sends finished stories to you on Telegram (free, no limits for this use).
// Needs two GitHub secrets: TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.
// Each story is sent as a full-quality file (no Telegram compression) with a
// caption that has the news credit, a tappable article link and your links.
import fs from "node:fs/promises";
import path from "node:path";

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

const esc = (s = "") => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

function captionHtml(story, brand) {
  const links = (brand.socials || []).filter((s) => s.url)
    .map((s) => `<a href="${esc(s.url)}">${({ instagram: "Instagram", youtube: "YouTube", website: "Website", linkedin: "LinkedIn", facebook: "Facebook", whatsapp: "WhatsApp" })[s.type] || s.type}</a>`)
    .join(" | ");
  const parts = [
    `<b>${esc(story.title)}</b>`,
    story.excerpt ? esc(story.excerpt) : "",
    `News credit: ${esc(story.source || "original source")}`,
    `<a href="${esc(story.link)}">Read the full article</a>`,
    story.pageUrl ? `Story page (for link sticker / caption): ${esc(story.pageUrl)}` : "",
    links
  ].filter(Boolean);
  let text = parts.join("\n\n");
  if (text.length > 1000) {
    // Telegram captions max out at 1024 characters: drop the excerpt first.
    text = parts.filter((p) => p !== esc(story.excerpt)).join("\n\n").slice(0, 1000);
  }
  return text;
}

async function call(method, form) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", body: form });
  const body = await res.json().catch(() => ({}));
  if (!body.ok) throw new Error(`Telegram ${method} failed: ${body.description || res.status}`);
  return body;
}

export function telegramEnabled() {
  return Boolean(token && chatId);
}

export async function sendStories(stories, files, brand) {
  if (!telegramEnabled()) {
    console.log("Telegram not set up (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID missing): skipping send.");
    return 0;
  }
  let sent = 0;
  for (const [i, story] of stories.entries()) {
    const file = files[i];
    const form = new FormData();
    form.append("chat_id", chatId);
    form.append("caption", captionHtml(story, brand));
    form.append("parse_mode", "HTML");
    form.append("document", new Blob([await fs.readFile(file)], { type: "image/png" }), path.basename(file));
    try {
      await call("sendDocument", form);
      sent += 1;
      const pdf = file.replace(/\.png$/, ".pdf");
      const hasPdf = await fs.access(pdf).then(() => true).catch(() => false);
      if (hasPdf) {
        const pdfForm = new FormData();
        pdfForm.append("chat_id", chatId);
        pdfForm.append("caption", "Clickable PDF: Read more and the social icons open their links. Share it in WhatsApp chats or groups.");
        pdfForm.append("document", new Blob([await fs.readFile(pdf)], { type: "application/pdf" }), path.basename(pdf));
        await call("sendDocument", pdfForm);
      }
    } catch (error) {
      console.log(`  could not send "${story.title.slice(0, 60)}": ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, 1500)); // stay well under Telegram rate limits
  }
  console.log(`Sent ${sent}/${stories.length} stories to Telegram.`);
  return sent;
}

// Ready-to-paste caption with the share link. Sent after the website is live,
// so Telegram (and later WhatsApp/Instagram) can show the rich preview card.
export function captionText(story, brand) {
  return [
    story.title,
    "",
    story.excerpt && story.excerpt !== story.title ? story.excerpt.slice(0, 220) : "",
    "",
    `Read the full news 👉 ${story.shareUrl}`,
    "",
    `News credit: ${story.source || "original source"}`,
    `${brand.brandName} | Gurugram Real Estate`
  ].filter((line, k, all) => !(line === "" && all[k - 1] === "")).join("\n").trim();
}

export async function sendCaptions(items) {
  if (!telegramEnabled()) return 0;
  let sent = 0;
  for (const item of items) {
    const msg = new FormData();
    msg.append("chat_id", chatId);
    msg.append("text", item.text);
    msg.append("link_preview_options", JSON.stringify({ url: item.shareUrl, prefer_large_media: true }));
    try {
      await call("sendMessage", msg);
      sent += 1;
    } catch (error) {
      console.log(`  caption message failed: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  console.log(`Sent ${sent}/${items.length} ready-to-paste captions.`);
  return sent;
}
