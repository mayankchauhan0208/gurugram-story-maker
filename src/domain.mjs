// Switches the news website to the custom domain (propertymaster.org) as soon
// as its DNS points to GitHub Pages. Safe to run on every workflow run:
// - DNS not ready yet  -> does nothing (site stays on the github.io address)
// - DNS ready          -> writes docs/CNAME (connects Pages), rebuilds pages
// - already switched   -> does nothing
// Prints "switched=true|false" and "domain=<name>" for the workflow.
import fs from "node:fs/promises";
import dns from "node:dns/promises";
import path from "node:path";
import { rebuildHome } from "./site.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const settingsFile = path.join(root, "config", "settings.json");
const settings = JSON.parse(await fs.readFile(settingsFile, "utf8"));
const brand = JSON.parse(await fs.readFile(path.join(root, "config", "brand.json"), "utf8"));
const domain = String(settings.customDomain || "").trim().toLowerCase();
const GITHUB_IPS = ["185.199.108.153", "185.199.109.153", "185.199.110.153", "185.199.111.153"];

function out(key, value) {
  console.log(`${key}=${value}`);
  if (process.env.GITHUB_OUTPUT) return fs.appendFile(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
}

await out("domain", domain);
if (!domain) { console.log("No customDomain set."); await out("switched", "false"); process.exit(0); }

const target = `https://${domain}`;
const cnameFile = path.join(root, "docs", "CNAME");
const already = (await fs.readFile(cnameFile, "utf8").catch(() => "")).trim().toLowerCase() === domain;
let ready = false;
try {
  const ips = await dns.resolve4(domain);
  ready = ips.length > 0 && ips.every((ip) => GITHUB_IPS.includes(ip));
  console.log(`${domain} A records: ${ips.join(", ")} -> ${ready ? "pointing to GitHub" : "not GitHub yet"}`);
} catch (e) {
  console.log(`${domain}: no DNS answer yet (${e.code || e.message})`);
}
await out("ready", ready ? "true" : "false");

if (!ready || already) {
  if (already) console.log("Website is already connected to the custom domain.");
  await out("switched", "false");
  await out("live", already ? "true" : "false");
  process.exit(0);
}

// DNS is live: connect GitHub Pages to the domain (QR codes and links already use it).
await fs.writeFile(cnameFile, `${domain}\n`);
if (String(settings.siteUrl || "").replace(/\/$/, "") !== target) {
  settings.previousSiteUrl = settings.siteUrl;
  settings.siteUrl = target;
  await fs.writeFile(settingsFile, `${JSON.stringify(settings, null, 2)}\n`);
}
await rebuildHome(brand, target).catch((e) => console.log(`Page rebuild skipped: ${e.message}`));
console.log(`Connected the website to ${target}`);
await out("switched", "true");
await out("live", "true");
