// This tool's own Gurugram news finder, independent of the Real-Estate-News
// engine. It reads Bing News RSS feeds for many Gurugram property searches,
// which cover every outlet at once (TOI, HT, ET, Tribune, Business Standard,
// Construction World, ...), then keeps only items that are:
//   - about Gurugram (or a Gurugram corridor/area)
//   - about real estate or infrastructure
//   - positive (no crime/court/penalty/negative words)
//   - from the look-back window
// The article page is read later (photo, opening lines) like every story.
import { isStoryWorthy } from "./positive.mjs";

const QUERIES = [
  "Gurugram real estate",
  "Gurgaon real estate",
  "Gurugram housing project",
  "Gurugram residential project launch",
  "Gurugram commercial project",
  "Gurugram property market",
  "New Gurugram project",
  "Dwarka Expressway project",
  "Golf Course Extension Road project",
  "Southern Peripheral Road Gurugram",
  "Sohna Road project Gurugram",
  "GMDA Gurugram",
  "Gurugram metro",
  "Gurugram land deal",
  "DLF Gurugram",
  "M3M Gurugram",
  "Godrej Properties Gurugram",
  "Signature Global Gurugram"
];

// The HEADLINE must be about Gurugram: it names Gurugram/Gurgaon, or a place
// that is only in Gurugram. "Dwarka Expressway" alone is not enough (part of it
// is in Delhi), and a headline about another city is never Gurugram news.
const GURUGRAM = /\b(gurugram|gurgaon|gurugram's|gurgaon's)\b/i;
const GURUGRAM_ONLY_PLACES = /\b(new gurugram|golf course (extension )?road|southern peripheral road|sohna|manesar|cyber ?city|udyog vihar|kherki daula|pataudi|farrukhnagar|global city)\b/i;
const OTHER_CITY = /\b(delhi|new delhi|noida|greater noida|ghaziabad|faridabad|mumbai|pune|bengaluru|bangalore|hyderabad|chennai|kolkata|jaipur|lucknow|chandigarh|mohali|ahmedabad)\b/i;
function aboutGurugram(title) {
  if (GURUGRAM.test(title)) return true;
  return GURUGRAM_ONLY_PLACES.test(title) && !OTHER_CITY.test(title);
}
const TOPIC = /\b(real estate|realty|property|properties|housing|homes?|apartments?|flats?|villas?|plots?|floors|residential|residences|commercial|office|retail|mall|township|project|launch|launches|launched|sold|sales|bookings|land|acre|hectare|sector\s?\d+|crore|metro|expressway|flyover|underpass|elevated|road|corridor|infrastructure|gmda|hsvp|dtcp|rera|developer|builder|data cent(re|er)|warehouse|hotel|hospital)\b/i;
const NEGATIVE = /\b(scrap(s|ped|ping)?|shelved|stalled|halted|put on hold|delayed|delay|unauthori[sz]ed|unauthori[sz]ed construction|drive against|anti-encroachment|encroachments?|razed|sealing drive|notice|show-cause|violation|violat(e|ed|ing)|penali[sz]ed|blacklist|lapse|lapsed|irregularit(y|ies)|murder|killed|dead|death|died|rape|molest|assault|attack|robbery|loot|theft|stolen|fraud|scam|cheat|arrest|arrested|held|police|fir\b|court|sc\b|supreme court|high court|hc\b|tribunal|ngt|petition|penalty|fine[ds]?\b|seal(ed|ing)?|demolition|demolish|bulldoz|illegal|encroach|crackdown|raid|probe|ed raid|ban|banned|stay|stayed|protest|delay(ed|s)?|stalled|stuck|waterlog|flood|pollution|smog|garbage|accident|crash|fire|collapse|complaint|dues|default|insolven|nclt|bankrupt|refund|homebuyers? (protest|stuck)|denied|cancelled|cancel|slump|decline|falls?|drop|crisis|traffic jam|jam)\b/i;

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

function decodeXml(text = "") {
  return String(text)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim();
}

const tag = (xml, name) => decodeXml((xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")) || [])[1] || "");

function realLink(link) {
  // Bing wraps links: .../apiclick.aspx?...&url=<encoded original>&...
  try {
    const u = new URL(link);
    const inner = u.searchParams.get("url");
    return inner ? decodeURIComponent(inner) : link;
  } catch {
    return link;
  }
}

async function readFeed(query) {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setlang=en-IN&cc=IN&qft=sortbydate%3d%221%22`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "user-agent": UA, "accept-language": "en-IN,en;q=0.9" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => {
    const item = m[1];
    return {
      title: tag(item, "title"),
      link: realLink(tag(item, "link")),
      description: tag(item, "description"),
      date: tag(item, "pubDate"),
      source: tag(item, "News:Source") || "",
      image: (item.match(/<News:Image>([\s\S]*?)<\/News:Image>/i) || [])[1] || ""
    };
  });
}

const norm = (t = "") => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

// The search feed's summary is cut off mid-sentence ("... rise ...") and can
// repeat the headline. Keep only whole sentences, never the headline again.
export function cleanFeedSummary(text = "", title = "") {
  let t = String(text).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  t = t.replace(/\s*(\.{3,}|…)\s*$/, "…").replace(/(?<!\.)\.\.(?!\.)/g, ".");
  const head = norm(title).slice(0, 30);
  const sentences = t.split(/(?<=[.!?…])\s+(?=["'‘“(]?[A-Z0-9])/);
  const keep = [];
  for (const raw of sentences) {
    const sen = raw.trim();
    if (!sen) continue;
    if (/…$/.test(sen) || !/[.!?]$/.test(sen)) break; // cut-off sentence: stop here
    if (head && norm(sen).startsWith(head)) continue;   // the headline again
    keep.push(sen);
  }
  return keep.join(" ");
}

export async function searchGurugramNews({ lookbackDays = 1, existing = [], madeTitles = new Set(), madeLinks = new Set(), minScore = 0 } = {}) {
  const since = Date.now() - Number(lookbackDays || 1) * 864e5;
  const known = new Set(existing.flatMap((s) => [norm(s.title), String(s.link || "").replace(/^https?:\/\/(www\.)?/, "")]));
  const found = [];
  let feedsOk = 0;
  let items = 0;
  const report = { notCity: 0, notTopic: 0, negative: 0, old: 0, notPositive: 0 };

  for (const query of QUERIES) {
    let list = [];
    try {
      list = await readFeed(query);
      feedsOk += 1;
    } catch (e) {
      console.log(`  search feed failed (${query}): ${e.message}`);
      continue;
    }
    for (const item of list) {
      items += 1;
      if (!item.title || !/^https?:/.test(item.link)) continue;
      const bare = item.link.replace(/^https?:\/\/(www\.)?/, "");
      const t = norm(item.title);
      if (known.has(t) || known.has(bare) || madeTitles.has(t) || madeLinks.has(bare)) continue;
      const time = new Date(item.date).getTime();
      if (!time || time < since) { report.old += 1; continue; }
      const text = `${item.title}. ${item.description}`;
      if (!aboutGurugram(item.title)) { report.notCity += 1; continue; }
      if (!TOPIC.test(text)) { report.notTopic += 1; continue; }
      if (NEGATIVE.test(item.title) || NEGATIVE.test(item.description)) { report.negative += 1; continue; }
      const p = isStoryWorthy({ title: item.title, description: item.description }, minScore);
      if (!p.ok) { report.notPositive += 1; continue; }
      known.add(t); known.add(bare);
      found.push({
        title: item.title,
        link: item.link,
        source: item.source,
        date: new Date(time).toISOString(),
        excerpt: "",
        image: "",
        // fallbacks from the search feed itself, used only if the article page can't be opened
        searchDescription: cleanFeedSummary(item.description, item.title),
        searchImage: item.image ? item.image.replace(/&amp;/g, "&").replace(/^http:/, "https:") : "",
        label: p.label,
        score: p.score,
        fromApp: true, // read its article page (title, photo, opening lines) before use
        origin: "search",
        ids: [`search:${bare}`]
      });
    }
  }
  console.log(`Own Gurugram search: ${feedsOk}/${QUERIES.length} feeds read, ${items} items, ${found.length} new positive Gurugram stor${found.length === 1 ? "y" : "ies"} ` +
    `(skipped: old ${report.old}, not Gurugram ${report.notCity}, not property ${report.notTopic}, negative ${report.negative}, not positive ${report.notPositive}).`);
  for (const s of found) console.log(`  found: ${s.title.slice(0, 90)} (${s.source || new URL(s.link).hostname})`);
  return found.sort((a, b) => (b.score || 0) - (a.score || 0));
}
