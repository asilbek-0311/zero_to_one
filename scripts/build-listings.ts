/**
 * data/tashkent_restaurants.json -> src/lib/listings/listings.json
 *
 *   pnpm listings:build
 *
 * Keeps the places marked `show_on_site` (a restaurant or banquet hall with a
 * phone we trust) that are not partners yet: partners are bookable and come
 * from the database. Tidies names, addresses and cuisines, and drops doubles.
 * To take a place off the website, add its id to HIDDEN and run this again.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { Listing } from "../src/lib/listings/types";

interface Source {
  id: string;
  name: string;
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  phone: string | null;
  phone_reliability: string;
  district: string;
  address: string | null;
  lat: number;
  lon: number;
  cuisine: string[];
  opening_hours: string | null;
  instagram: string | null;
  show_on_site: boolean;
  partner: boolean;
}

/** Restaurants that asked to be removed. */
const HIDDEN = new Set<string>([]);

/** Social media handles and typos, written the way the place would. */
const NAMES: Record<string, string> = {
  '"Rayhon" oilaviy taomlari - Qatortol filiali': "Rayhon (Qatortol)",
  "1001Gece_Restaurant": "1001 Gece",
  "Bettery organic page": "Bettery",
  "BeerLoga-кафе в Ташкенте": "BeerLoga",
  "Chinar.uz": "Chinar",
  ecocafetashkent: "Eco Cafe",
  galata_restaurant_tash: "Galata",
  "O`zbegim": "O'zbegim",
  'Oilaviy Restoran "Kuvshin" Семейный Ресторан': "Kuvshin",
  "Ora.tashkent": "Ora",
  'Resturant "Sulton"': "Sulton",
  "Ribambelle.uzb": "Ribambelle",
  Shox_makon: "Shox Makon",
  TepsiEt_uz: "Tepsi Et",
  uztandir: "Uz Tandir",
  Welldone_turkish_steakhouse_uz: "Well Done Turkish Steakhouse",
  "Кафе Бухара (Телевышка) | Bukhara Cafe": "Кафе Бухара (Телевышка)",
  "Среднеазиатский Центр Плова | O'rto Osiyo Osh Markazi": "Среднеазиатский Центр Плова",
  "Шашлик-Машлик.uzb": "Шашлик-Машлик",
  султан: "Султан",
};

const DISTRICTS: Record<string, string> = {
  Bektemir: "bektemir",
  Chilonzor: "chilonzor",
  Mirobod: "mirobod",
  "Mirzo Ulug‘bek": "mirzo-ulugbek",
  Olmazor: "olmazor",
  Sergeli: "sergeli",
  Shayxontohur: "shayxontohur",
  Uchtepa: "uchtepa",
  Yakkasaroy: "yakkasaroy",
  Yangihayot: "yangihayot",
  Yashnobod: "yashnobod",
  Yunusobod: "yunusobod",
};

/** Site category: what the sources call it, and words in the name that say it plainly. */
const CUISINES: [key: string, tags: string[], name: RegExp][] = [
  ["uzbek", ["uzbek", "local", "national"], /plov|palov|плов|osh markaz|taomlar|choyxona|чайхан|lagman|лагман|xorazm|бешбармо|beshqozon|tandir|zigir/i],
  ["asian", ["asian", "japanese", "sushi", "korean", "chinese", "noodle", "ramen", "vietnamese", "thai", "indian"], /sushi|суши|ramen|korean|корейск|japon|япон|tomyum|malatang|\bwok\b|seoul|сеул|vietnam|лапша|teriyaki|теппаньяки|роллов/i],
  ["turkish", ["turkish", "middle_eastern", "oriental", "lebanese", "arab"], /turk|istanbul|ankara|kebap|bosphorus|trabzon|karadeniz|k[oö]fteci|uskudar|taksim|osmanli|galata|mandi|lebnen|gece/i],
  ["caucasian", ["georgian", "caucasian", "azerbaijani", "armenian"], /грузин|gruzin|хачапури|gamarjoba|кавказ|армянск|баку|багратион|araks|manana/i],
  ["grill", ["barbecue", "steakhouse", "steak_house", "kebab", "grill", "bar_and_grill"], /steak|grill|гриль|shashlik|шашлик|шашлык|мангал|\bmeat|kebab|gosht|мясной|sirali/i],
  ["european", ["european", "italian", "pasta", "pizza", "french", "german", "greek", "mediterranean", "spanish"], /ristorante|osteria|italian|bistro|brasserie|gasthaus|bavaria|greek|notte|сыроварня|cucina|perfetto/i],
  ["russian", ["russian", "eastern_european"], /трактир|бабушки|пастернак/i],
];

/** Says nothing to someone who is searching. */
const VAGUE = new Set(["regional", "local", "national", "theme", "international", "oriental", "comfort_food", "asian"]);

const clean = (value: string) => value.replace(/_/g, " ").replace(/\s+/g, " ").trim();

function address(raw: string | null): string | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((p) => clean(p).replace(/^(г\.?\s*)?(Ташкент|Toshkent|Tashkent)(\s+(shahri|city))?\s*/i, ""))
    // Phone numbers belong behind the button, not in the address.
    .map((p) => p.replace(/(?:тел\.?:?\s*|tel\.?:?\s*)?\+?\d[\d\s()-]{7,}\d/gi, "").trim())
    .filter((p) => p && !/^(Узбекистан|Uzbekistan|O.?zbekiston|\d{6}|Toshkent shahri)$/i.test(p));
  const text = parts.join(", ").replace(/Ko'Chasi/g, "ko'chasi").replace(/Yo'Li/g, "yo'li").replace(/[ʻ‘`]/g, "'");
  return /\p{L}{3}/u.test(text) && text.length <= 90 ? text : null;
}

const hours = (raw: string | null) =>
  raw === "24/7" ? "24/7" : (/^Mo-Su (\d\d:\d\d)-(\d\d:\d\d)$/.exec(raw ?? "")?.slice(1).join("–").replace("24:00", "00:00") ?? null);

function instagram(raw: string | null): string | null {
  const handle = /instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/.exec(raw ?? "")?.[1];
  return handle && !["p", "explore", "reel"].includes(handle) ? handle : null;
}

const metres = (a: Listing, b: Listing) => Math.hypot((a.lat - b.lat) * 111_000, (a.lon - b.lon) * 83_500);

const rows = (JSON.parse(readFileSync("data/tashkent_restaurants.json", "utf8")) as Source[]).filter(
  (r) => r.show_on_site && !r.partner && r.phone && !HIDDEN.has(r.id),
);

const places = rows.map((r) => {
  const name = NAMES[r.name] ?? clean(r.name);
  const aliases = [...new Set([r.name, r.name_uz, r.name_ru, r.name_en].filter((n): n is string => Boolean(n)).map(clean))].filter((n) => n !== name);
  const names = [r.name, ...aliases].join(" ");
  const tags = r.cuisine.map((c) => c.toLowerCase());
  const district = DISTRICTS[r.district];
  if (!district) throw new Error(`Unknown district: ${r.district}`);
  const listing: Listing = {
    id: r.id,
    name,
    aliases,
    tags: tags.filter((tag) => !VAGUE.has(tag)),
    district,
    address: address(r.address),
    lat: r.lat,
    lon: r.lon,
    cuisines: CUISINES.filter(([, keys, word]) => keys.some((k) => tags.includes(k)) || word.test(names)).map(([key]) => key),
    hours: hours(r.opening_hours),
    instagram: instagram(r.instagram),
    phone: r.phone as string,
  };
  // The most trusted and best described places come first.
  const score = (r.phone_reliability === "strong" ? 4 : 0) + (listing.cuisines.length ? 2 : 0) + (listing.address ? 1 : 0) + (listing.hours ? 1 : 0) + (listing.instagram ? 1 : 0);
  return { listing, score };
});

places.sort((a, b) => b.score - a.score || a.listing.name.localeCompare(b.listing.name));
const key = (p: Listing) => p.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const unique: Listing[] = [];
for (const { listing: p } of places) {
  const double = unique.some((u) => key(u) === key(p) && (metres(u, p) < 150 || (u.phone === p.phone && !p.address)));
  if (!double) unique.push(p);
}

// Branches of one chain are spread out: every place once, then second branches, and so on.
const seen = new Map<string, number>();
const out = unique
  .map((listing) => {
    const turn = seen.get(key(listing)) ?? 0;
    seen.set(key(listing), turn + 1);
    return { listing, turn };
  })
  .toSorted((a, b) => a.turn - b.turn)
  .map(({ listing }) => listing);

writeFileSync("src/lib/listings/listings.json", `[\n${out.map((l) => JSON.stringify(l)).join(",\n")}\n]\n`);
console.log(`${out.length} places (${rows.length - out.length} doubles dropped), ${out.filter((l) => l.cuisines.length).length} with a cuisine, ${out.filter((l) => l.address).length} with an address, ${out.filter((l) => l.hours).length} with hours`);
