// Sends finished stories to Telegram (free). Needs GitHub secrets
// TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.
//
// For every story, in this order:
//   1. FORWARD-READY POST: the story image + a short caption with the share
//      link. Forward it to a WhatsApp group as it is (Telegram: Share/Forward).
//   2. HD FILE: the same image at full quality, for Instagram stories / status.
//   3. COPY-READY CAPTION (sent a little later, once the share page is live):
//      text with a rich link preview card. Long-press -> Copy -> paste anywhere.
// Every Telegram call is retried automatically.
import fs from "node:fs/promises";
import path from "node:path";

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

const esc = (s = "") => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function telegramEnabled() {
  return Boolean(token && chatId);
}

// Retries network errors, Telegram rate limits (429) and server errors.
async function call(method, makeForm, attempts = 5) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", body: await makeForm(), signal: AbortSignal.timeout(60000) });
      const body = await res.json().catch(() => ({}));
      if (body.ok) return body;
      last = new Error(`Telegram ${method} failed: ${body.description || res.status}`);
      if (res.status === 400 || res.status === 403) break; // bad request / bot blocked: retrying won't help
      await sleep(((body.parameters && body.parameters.retry_after) || i * 5) * 1000);
    } catch (error) {
      last = error;
      await sleep(i * 5000);
    }
  }
  throw last;
}

function shortExcerpt(story, max = 200) {
  const ex = String(story.excerpt || "").trim();
  if (!ex || ex === story.title) return "";
  return ex.length <= max ? ex : `${ex.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

// The only message per story: story image + caption with embedded links.
//   📰 Read full article        (links to the original news article)
//   Follow us on:
//   Instagram | YouTube | LinkedIn   (each links to the Property Master page)
function postCaption(story, brand) {
  const pick = (type) => (brand.socials || []).find((x) => x.type === type && x.url);
  const follow = [["instagram", "Instagram"], ["youtube", "YouTube"], ["linkedin", "LinkedIn"]]
    .map(([type, label]) => pick(type) ? `<a href="${esc(pick(type).url)}">${label}</a>` : "")
    .filter(Boolean).join(" | ");
  return [
    `<a href="${esc(story.link)}">📰 Read full article</a>`,
    follow ? `Follow us on:\n${follow}` : ""
  ].filter(Boolean).join("\n\n");
}

// Plain text for the copy-ready caption (WhatsApp, Instagram, LinkedIn...).
export function captionText(story, brand) {
  return [
    story.title,
    "",
    shortExcerpt(story, 220),
    "",
    `📰 Read full news 👉 ${story.shareUrl || story.link}`,
    "",
    `News credit: ${story.source || "original source"}`,
    `${brand.brandName} | Gurugram Real Estate`
  ].filter((line, k, all) => !(line === "" && all[k - 1] === "")).join("\n").trim();
}

export async function sendStories(stories, files, brand) {
  if (!telegramEnabled()) {
    console.log("Telegram not set up (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID missing): skipping send.");
    return 0;
  }
  let sent = 0;
  for (const [i, story] of stories.entries()) {
    const file = files[i];
    const bytes = await fs.readFile(file);
    try {
      // 1. Forward-ready post
      await call("sendPhoto", () => {
        const f = new FormData();
        f.append("chat_id", chatId);
        f.append("caption", postCaption(story, brand));
        f.append("parse_mode", "HTML");
        f.append("show_caption_above_media", "false");
        f.append("photo", new Blob([bytes], { type: "image/png" }), path.basename(file));
        return f;
      });
      sent += 1;
    } catch (error) {
      console.log(`  could not send "${story.title.slice(0, 60)}": ${error.message}`);
    }
    await sleep(1500);
  }
  console.log(`Sent ${sent}/${stories.length} stories to Telegram.`);
  return sent;
}

// 3. Copy-ready captions with rich link previews (sent once the pages are live).
export async function sendCaptions(items) {
  if (!telegramEnabled()) return 0;
  let sent = 0;
  for (const item of items) {
    try {
      await call("sendMessage", () => {
        const f = new FormData();
        f.append("chat_id", chatId);
        f.append("text", `📋 Copy & paste caption:\n\n${item.text}`);
        f.append("link_preview_options", JSON.stringify({ url: item.shareUrl, prefer_large_media: true }));
        return f;
      });
      sent += 1;
    } catch (error) {
      console.log(`  caption message failed: ${error.message}`);
    }
    await sleep(1200);
  }
  console.log(`Sent ${sent}/${items.length} copy-ready captions.`);
  return sent;
}
