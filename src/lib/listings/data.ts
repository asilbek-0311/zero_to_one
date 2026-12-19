import { normalizeForSearch } from "@/lib/restaurants/presentation";
import raw from "./listings.json";
import type { Listing, PublicListing } from "./types";

/** Real restaurants of Tashkent from open data (data/README.md), made by scripts/build-listings.ts. */
export const LISTINGS = raw as Listing[];

/** Required by the licences of the data (data/README.md). */
export const DATA_CREDIT = {
  text: "© OpenStreetMap contributors (ODbL), Overture Maps Foundation",
  href: "https://www.openstreetmap.org/copyright",
} as const;

const byId = new Map(LISTINGS.map((l) => [l.id, l]));

export function findListing(id: string): Listing | undefined {
  return byId.get(id);
}

/** The phone stays on the server until someone asks for it. */
export function toPublic(listing: Listing): PublicListing {
  return {
    id: listing.id,
    name: listing.name,
    district: listing.district,
    address: listing.address,
    lat: listing.lat,
    lon: listing.lon,
    cuisines: listing.cuisines,
    hours: listing.hours,
    instagram: listing.instagram,
  };
}

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
  ў: "o", қ: "k", ғ: "g", ҳ: "h",
}; // prettier-ignore

/** One spelling for both alphabets: "Суши", "sushi"; "Qo'qon", "Коқон"; "Xiva", "Khiva". */
export function searchKey(value: string): string {
  return normalizeForSearch(value)
    .normalize("NFD")
    .replace(/(?<=[a-z])\p{M}/gu, "")
    .normalize("NFC")
    .replace(/[\u0400-\u04ff]/g, (letter) => LATIN[letter] ?? letter)
    .replace(/kh|x/g, "h")
    .replace(/zh/g, "j")
    .replace(/q/g, "k")
    .replace(/w/g, "v")
    .replace(/ı/g, "i")
    .replace(/'/g, "");
}

/** Words people type for a kind of food, next to what the sources call it. */
const FOOD_WORDS: Record<string, string> = {
  sushi: "суши роллы yapon", japanese: "японская суши yapon", korean: "корейская koreys", chinese: "китайская xitoy", noodle: "лапша", ramen: "рамен",
  italian: "итальянская italyan паста пицца", pasta: "итальянская паста", pizza: "пицца", georgian: "грузинская gruzin хачапури", turkish: "турецкая turk кебаб",
  steakhouse: "стейк steak мясо", steak_house: "стейк steak мясо", barbecue: "шашлык гриль", kebab: "кебаб шашлык", seafood: "рыба морепродукты baliq", fish: "рыба baliq",
  russian: "русская rus", uzbek: "узбекская milliy", indian: "индийская hind", mexican: "мексиканская", german: "немецкая", greek: "греческая", buffet: "шведский стол",
  breakfast_and_brunch: "завтрак nonushta", coffee_shop: "кофе qahva", vietnamese: "вьетнамская",
}; // prettier-ignore

const searchText = new Map(
  LISTINGS.map((l) => [l.id, searchKey([l.name, ...l.aliases, l.district, l.address ?? "", ...l.tags.flatMap((tag) => [tag, FOOD_WORDS[tag] ?? ""])].join(" "))]),
);

/** Every word of the query must match somewhere: "суши чиланзар" finds sushi places in Chilonzor. */
export function searchListings(filters: { q: string; cuisine: string | null }, labelsOf: (listing: Listing) => string[]): Listing[] {
  const words = searchKey(filters.q).split(/\s+/).filter(Boolean);
  return LISTINGS.filter((listing) => {
    if (filters.cuisine && !listing.cuisines.includes(filters.cuisine)) return false;
    if (words.length === 0) return true;
    const haystack = `${searchText.get(listing.id)} ${searchKey(labelsOf(listing).join(" "))}`;
    return words.every((word) => haystack.includes(word));
  });
}
