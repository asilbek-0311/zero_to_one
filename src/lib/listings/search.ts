import { normalizeForSearch } from "@/lib/restaurants/presentation";
import type { SearchableListing } from "./types";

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

/** Names, place and food words of one restaurant, ready for `searchListings`. */
export function searchTextOf(l: { name: string; aliases: string[]; district: string; address: string | null; tags: string[] }): string {
  return searchKey([l.name, ...l.aliases, l.district, l.address ?? "", ...l.tags.flatMap((tag) => [tag, FOOD_WORDS[tag] ?? ""])].join(" "));
}

/** Every word of the query must match somewhere: "суши чиланзар" finds sushi places in Chilonzor. */
export function searchListings<T extends SearchableListing>(
  listings: readonly T[],
  filters: { q: string; cuisine: string | null },
  labelsOf: (listing: T) => string[],
): T[] {
  const words = searchKey(filters.q).split(/\s+/).filter(Boolean);
  return listings.filter((listing) => {
    if (filters.cuisine && !listing.cuisines.includes(filters.cuisine)) return false;
    if (words.length === 0) return true;
    const haystack = `${listing.searchText} ${searchKey(labelsOf(listing).join(" "))}`;
    return words.every((word) => haystack.includes(word));
  });
}
