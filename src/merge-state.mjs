// Used when saving clashes with another run: merge this run's "already made"
// list and website news list into the latest versions on GitHub, then
// rebuild the website pages. Nothing either run made is lost.
// usage: node src/merge-state.mjs <our made-stories.json> <our news.json>
import fs from "node:fs/promises";
import path from "node:path";
import { rebuildHome } from "./site.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [oursMadeFile, oursNewsFile] = process.argv.slice(2);
const read = async (file, fallback) => { try { return JSON.parse(await fs.readFile(file, "utf8")); } catch { return fallback; } };
const union = (a = [], b = []) => [...new Set([...a, ...b])];

const madeFile = path.join(root, "state", "made-stories.json");
const theirsMade = await read(madeFile, {});
const oursMade = await read(oursMadeFile, {});
const made = { updatedAt: new Date().toISOString() };
for (const key of ["ids", "titles", "images", "links"]) made[key] = union(theirsMade[key], oursMade[key]).slice(-3000);
await fs.writeFile(madeFile, JSON.stringify(made, null, 2));

const newsFile = path.join(root, "docs", "news.json");
const theirsNews = await read(newsFile, []);
const oursNews = await read(oursNewsFile, []);
const bySlug = new Map();
for (const item of [...theirsNews, ...oursNews]) bySlug.set(item.slug, { ...(bySlug.get(item.slug) || {}), ...item });
const news = [...bySlug.values()].sort((a, b) => String(b.madeAt || "").localeCompare(String(a.madeAt || "")));
await fs.writeFile(newsFile, JSON.stringify(news, null, 2));

const brand = JSON.parse(await fs.readFile(path.join(root, "config", "brand.json"), "utf8"));
const settings = JSON.parse(await fs.readFile(path.join(root, "config", "settings.json"), "utf8"));
await rebuildHome(brand, settings.siteUrl);
console.log(`Merged with the latest saved state: ${made.titles.length} made titles, ${news.length} website stories.`);
