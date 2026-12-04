// Sends finished stories by email (free with a Gmail account + App Password).
// Needs GitHub secrets: EMAIL_USER (your Gmail address), EMAIL_APP_PASSWORD
// (a 16-letter Google App Password, NOT your normal password) and EMAIL_TO
// (where to send; can be the same address, or several separated by commas).
// One email per run with all new stories attached at full quality.
import path from "node:path";

const user = process.env.EMAIL_USER;
const pass = process.env.EMAIL_APP_PASSWORD;
const to = process.env.EMAIL_TO || user;

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const NAMES = { instagram: "Instagram", youtube: "YouTube", website: "Website", linkedin: "LinkedIn", facebook: "Facebook", whatsapp: "WhatsApp" };

export function emailEnabled() {
  return Boolean(user && pass);
}

function storyBlock(story, cid) {
  return `
  <tr><td style="padding:24px 0;border-bottom:1px solid #eee">
    <img src="cid:${cid}" width="270" style="float:left;margin:0 20px 10px 0;border-radius:10px;border:1px solid #eee">
    <div style="font:700 12px Arial;letter-spacing:2px;color:#e31e24">${esc(story.label || "")}</div>
    <div style="font:700 20px Arial;color:#1c2126;margin:6px 0 10px">${esc(story.title)}</div>
    ${story.excerpt ? `<div style="font:15px Georgia,serif;color:#444;line-height:1.5">${esc(story.excerpt)}</div>` : ""}
    <div style="font:14px Arial;color:#6f7f80;margin-top:12px">News credit: <b style="color:#1c2126">${esc(story.source || "original source")}</b></div>
    <a href="${esc(story.link)}" style="display:inline-block;margin-top:12px;background:#e31e24;color:#fff;text-decoration:none;font:700 14px Arial;padding:10px 18px;border-radius:99px">Read the full article</a>
    <div style="clear:both"></div>
  </td></tr>`;
}

export async function emailStories(stories, files, brand) {
  if (!emailEnabled()) {
    console.log("Email not set up (EMAIL_USER / EMAIL_APP_PASSWORD missing): skipping email.");
    return 0;
  }
  const nodemailer = (await import("nodemailer")).default;
  const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });

  const links = (brand.socials || []).filter((s) => s.url)
    .map((s) => `<a href="${esc(s.url)}" style="color:#e31e24">${NAMES[s.type] || s.type}</a>`).join(" &nbsp;|&nbsp; ");
  const attachments = files.map((file, i) => ({ filename: path.basename(file), path: file, cid: `story${i}` }));
  const html = `
  <div style="max-width:640px;margin:auto;font-family:Arial">
    <div style="font:700 22px Arial;color:#1c2126">${stories.length} new Gurugram ${stories.length === 1 ? "story" : "stories"} ready</div>
    <div style="font:14px Arial;color:#6f7f80;margin-top:4px">Full-size images are attached. Save them and post to your story or status.</div>
    <table width="100%" cellpadding="0" cellspacing="0">${stories.map((s, i) => storyBlock(s, `story${i}`)).join("")}</table>
    <div style="font:13px Arial;color:#6f7f80;margin-top:18px">${links}</div>
  </div>`;
  const text = stories.map((s) => `${s.title}\nNews credit: ${s.source}\nRead the full article: ${s.link}`).join("\n\n");

  try {
    await transport.sendMail({
      from: `"${brand.brandName || "Story Maker"} Stories" <${user}>`,
      to,
      subject: `${stories.length} new Gurugram ${stories.length === 1 ? "story" : "stories"}: ${stories[0].title.slice(0, 70)}`,
      text,
      html,
      attachments
    });
    console.log(`Emailed ${stories.length} stories to ${to}.`);
    return stories.length;
  } catch (error) {
    console.log(`Email failed: ${error.message}`);
    return 0;
  }
}
