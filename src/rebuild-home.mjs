import fs from "node:fs/promises";
import { rebuildHome } from "./site.mjs";
const brand = JSON.parse(await fs.readFile(new URL("../config/brand.json", import.meta.url), "utf8"));
const settings = JSON.parse(await fs.readFile(new URL("../config/settings.json", import.meta.url), "utf8"));
await rebuildHome(brand, settings.siteUrl);
console.log("Home page rebuilt.");
