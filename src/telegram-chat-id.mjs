// Helper: prints your Telegram chat ID.
// 1) Open your bot in Telegram and send it any message (e.g. "hi").
// 2) Run:  TELEGRAM_BOT_TOKEN=xxxx node src/telegram-chat-id.mjs
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("Set TELEGRAM_BOT_TOKEN first.");
  process.exit(1);
}
const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
const body = await res.json();
const chats = new Map();
for (const u of body.result || []) {
  const chat = (u.message || u.channel_post || {}).chat;
  if (chat) chats.set(chat.id, chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.username);
}
if (!chats.size) console.log("No messages found. Send your bot a message in Telegram, then run this again.");
for (const [id, name] of chats) console.log(`Chat ID: ${id}  (${name})`);
