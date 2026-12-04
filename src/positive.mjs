// Extra "good news only" layer on top of the Real-Estate-News filters.
// The engine already rejects negative/crime news (filter 3) and non-positive
// real estate news (filter 4). This adds a stricter story-worthiness check:
// a story needs clear positive signals and zero bad-news words.

const CATEGORIES = [
  {
    label: "NEW LAUNCH",
    words: ["launch", "launches", "launched", "unveil", "unveils", "new project", "new tower", "pre-launch", "phase 2", "new phase"]
  },
  {
    label: "INFRASTRUCTURE",
    words: ["metro", "expressway", "flyover", "underpass", "elevated road", "rapid rail", "rrts", "corridor", "connectivity",
      "road widening", "new road", "interchange", "tunnel", "airport", "inaugurat", "foundation stone", "infrastructure",
      "slip road", "bypass", "ring road", "rail link", "station", "bus terminal", "smart city", "civic project", "crore project", "crore plan"]
  },
  {
    label: "SALES BOOM",
    words: ["sold out", "sells out", "record sales", "record bookings", "bookings", "sales jump", "sales rise", "sales surge",
      "strong demand", "high demand", "demand rises", "highest ever", "record high", "all-time high"]
  },
  {
    label: "PRICE GROWTH",
    words: ["price rise", "prices rise", "prices rose", "appreciation", "appreciat", "capital values", "prices up", "price growth", "rental growth", "rents rise"]
  },
  {
    label: "BIG DEAL",
    words: ["acquires", "acquired", "acquisition", "land deal", "land parcel", "invests", "investment", "joint development", "invest", "to invest", "gains", "traction", "premium", "luxury",
      "partnership", "ties up", "crore deal", "leases", "leasing", "lease deal", "office space", "data centre", "data center"]
  },
  {
    label: "APPROVAL",
    words: ["approves", "approved", "approval", "clears", "cleared", "gets nod", "green signal", "sanction", "master plan",
      "licence granted", "license granted", "occupation certificate", "possession", "handover", "hands over", "registry",
      "notifies", "notified", "notification", "land use", "mixed land use", "zoning", "zone", "on agenda", "agenda", "proposal", "proposed", "plan for", "to develop", "development plan"]
  },
  {
    label: "MEGA PROJECT",
    words: ["global city", "township", "smart city", "hectare", "acre", "mega project", "new sector", "integrated", "commercial hub", "business district", "it park", "industrial park", "mall", "hospital", "school", "university"]
  },
  {
    label: "GROWTH",
    words: ["growth", "grows", "boost", "boosts", "surge", "jumps", "rises", "expansion", "expands", "milestone", "record", "top 10", "tops"]
  }
];

const BAD_WORDS = [
  "delay", "delayed", "stalled", "stuck", "fraud", "cheat", "scam", "arrest", "fir ", "f.i.r", "booked for", "raid", "ed ",
  "demolition", "demolish", "bulldoz", "sealed", "sealing", "seals", "arrears", "dues", "evict", "illegal", "encroach", "protest", "complaint", "dispute",
  "collapse", "fire", "death", "dead", "killed", "injured", "accident", "penalty", "fined", "fine of", "cancel", "cancelled",
  "insolvency", "nclt", "bankrupt", "default", "waterlog", "flood", "crack", "pollution", "garbage", "sewage", "decline",
  "declines", "fall", "falls", "slump", "slowdown", "drop", "drops", "dip", "unsold", "refund", "harass", "suicide",
  "murder", "theft", "rape", "probe", "notice to", "show-cause", "blacklist", "ban on", "halt", "halted", "stay order"
];

const escape = (word) => word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Matches the word at a word start; trailing letters allowed for stems like "inaugurat".
const has = (text, word) => new RegExp(`(?:^|[^a-z0-9])${escape(word)}${word.endsWith(" ") ? "(?:[^a-z0-9]|$)" : ""}`).test(text);

function textOf(article) {
  return ` ${[article.title, article.description].filter(Boolean).join(" ")} `.toLowerCase();
}

export function scorePositivity(article) {
  const text = textOf(article);
  const badHits = BAD_WORDS.filter((word) => has(text, word));
  let score = 0;
  let bestLabel = "GOOD NEWS";
  let bestCount = 0;

  for (const category of CATEGORIES) {
    const hits = category.words.filter((word) => has(text, word)).length;
    score += hits;
    if (hits > bestCount && category.label !== "GROWTH") {
      bestCount = hits;
      bestLabel = category.label;
    }
  }
  if (bestCount === 0 && score > 0) bestLabel = "GROWTH";

  return { score, label: bestLabel, badHits };
}

export function isStoryWorthy(article, minScore = 2) {
  const result = scorePositivity(article);
  return { ...result, ok: result.badHits.length === 0 && result.score >= minScore };
}
