// Runs after the website update is pushed: waits until the new share pages are
// live on GitHub Pages, then sends the ready-to-paste captions to Telegram.
import fs from "node:fs/promises";
import { sendCaptions } from "./telegram.mjs";

let items = [];
try { items = JSON.parse(await fs.readFile("output/pending-captions.json", "utf8")); } catch {}
if (!items.length) {
  console.log("No captions to send.");
  process.exit(0);
}
const deadline = Date.now() + 8 * 60 * 1000;
for (const item of items) {
  while (Date.now() < deadline) {
    const res = await fetch(item.shareUrl, { method: "GET", signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (res && res.ok) break;
    await new Promise((r) => setTimeout(r, 15000));
  }
}
await new Promise((r) => setTimeout(r, 5000));
await sendCaptions(items);
