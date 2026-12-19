import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { listings } from "@/db/schema";

/**
 * data/tashkent_restaurants.json -> the `listings` table. Every place is
 * stored with all we know. Guests see the ones marked `show_on_site` (a
 * restaurant or banquet hall with a phone we trust) that are not partners yet,
 * without doubles.
 */

export interface SourcePlace {
  id: string;
  name: string;
  name_uz: string | null;
  name_ru: string | null;
  name_en: string | null;
  phone: string | null;
  other_phones: string[];
  phone_reliability: "strong" | "medium" | "weak" | "no_phone";
  district: string;
  address: string | null;
  lat: number;
  lon: number;
  cuisine: string[];
  opening_hours: string | null;
  kind: string;
  website: string | null;
  instagram: string | null;
  telegram: string | null;
  facebook: string | null;
  email: string | null;
  details: Record<string, unknown>;
  last_updated: string | null;
  sources: string[];
  source_ids: string[];
  osm_url: string | null;
  show_on_site: boolean;
  partner: boolean;
}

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

type Row = typeof listings.$inferInsert;

const metres = (a: Row, b: Row) => Math.hypot((a.lat - b.lat) * 111_000, (a.lon - b.lon) * 83_500);
const key = (p: Row) => p.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Best first; branches of one chain are spread out: every place once, then second branches, and so on. */
function spread(rows: Row[]): Row[] {
  const seen = new Map<string, number>();
  return rows
    .map((row) => {
      const turn = seen.get(key(row)) ?? 0;
      seen.set(key(row), turn + 1);
      return { row, turn };
    })
    .toSorted((a, b) => a.turn - b.turn)
    .map(({ row }) => row);
}

export function prepareListings(source: readonly SourcePlace[]): Row[] {
  const TRUST = { strong: 4, medium: 0, weak: -10, no_phone: -20 } as const;
  const scored = source.map((r) => {
    const name = NAMES[r.name] ?? clean(r.name);
    const aliases = [...new Set([r.name, r.name_uz, r.name_ru, r.name_en].filter((n): n is string => Boolean(n)).map(clean))].filter((n) => n !== name);
    const tags = r.cuisine.map((c) => c.toLowerCase());
    const district = DISTRICTS[r.district];
    if (!district) throw new Error(`Unknown district: ${r.district}`);
    const names = [r.name, ...aliases].join(" ");
    const row: Row = {
      id: r.id,
      name,
      aliases,
      kind: r.kind,
      phone: r.phone,
      otherPhones: r.other_phones,
      phoneReliability: r.phone_reliability,
      district,
      address: address(r.address),
      lat: r.lat,
      lon: r.lon,
      cuisines: CUISINES.filter(([, keys, word]) => keys.some((k) => tags.includes(k)) || word.test(names)).map(([cuisine]) => cuisine),
      tags: tags.filter((tag) => !VAGUE.has(tag)),
      hours: hours(r.opening_hours),
      openingHours: r.opening_hours,
      instagram: instagram(r.instagram),
      links: Object.fromEntries(Object.entries({ website: r.website, instagram: r.instagram, telegram: r.telegram, facebook: r.facebook }).filter(([, url]) => url)),
      email: r.email,
      // The address as the source wrote it, when ours is a tidied version.
      details: r.address && r.address !== address(r.address) ? { ...r.details, source_address: r.address } : r.details,
      sources: r.sources,
      sourceIds: r.source_ids,
      osmUrl: r.osm_url,
      sourceUpdatedOn: r.last_updated,
      position: 0,
      isVisible: false,
    };
    const score = TRUST[r.phone_reliability] + (row.cuisines?.length ? 2 : 0) + (row.address ? 1 : 0) + (row.hours ? 1 : 0) + (row.instagram ? 1 : 0);
    return { row, score, wanted: r.show_on_site && !r.partner && Boolean(r.phone) };
  });
  scored.sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name));

  const visible: Row[] = [];
  const rest: Row[] = [];
  for (const { row, wanted } of scored) {
    const double = visible.some((u) => key(u) === key(row) && (metres(u, row) < 150 || (u.phone === row.phone && !row.address)));
    (wanted && !double ? visible : rest).push(row);
  }
  return [...spread(visible).map((row) => ({ ...row, isVisible: true })), ...rest].map((row, i) => ({ ...row, position: i + 1 }));
}

/**
 * Add new places and refresh the facts of known ones. `isVisible` of a known
 * place is left alone, so a restaurant someone has hidden stays hidden.
 */
export async function importListings(db: NodePgDatabase<typeof schema>, rows: Row[]): Promise<{ total: number; visible: number }> {
  return db.transaction(async (tx) => {
    const fresh = (column: string) => sql.raw(`excluded."${column}"`);
    for (let i = 0; i < rows.length; i += 200) {
      await tx
        .insert(listings)
        .values(rows.slice(i, i + 200))
        .onConflictDoUpdate({
          target: listings.id,
          set: {
            name: fresh("name"),
            aliases: fresh("aliases"),
            kind: fresh("kind"),
            phone: fresh("phone"),
            otherPhones: fresh("other_phones"),
            phoneReliability: fresh("phone_reliability"),
            district: fresh("district"),
            address: fresh("address"),
            lat: fresh("lat"),
            lon: fresh("lon"),
            cuisines: fresh("cuisines"),
            tags: fresh("tags"),
            hours: fresh("hours"),
            openingHours: fresh("opening_hours"),
            instagram: fresh("instagram"),
            links: fresh("links"),
            email: fresh("email"),
            details: fresh("details"),
            sources: fresh("sources"),
            sourceIds: fresh("source_ids"),
            osmUrl: fresh("osm_url"),
            sourceUpdatedOn: fresh("source_updated_on"),
            position: fresh("position"),
            updatedAt: new Date(),
          },
        });
    }
    const [count] = await tx
      .select({ total: sql<number>`count(*)`.mapWith(Number), visible: sql<number>`count(*) filter (where ${listings.isVisible})`.mapWith(Number) })
      .from(listings);
    return count;
  });
}
