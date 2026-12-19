import ru from "../../../messages/ru.json";
import uz from "../../../messages/uz.json";
import { CUISINES, FEATURES, OCCASIONS } from "@/lib/restaurants/presentation";
import type { AdminLocale } from "./locales";

/**
 * Cuisine, feature, occasion and price labels for the staff app, built on
 * the server from the public "Taxonomy" messages, so the admin client
 * bundle does not carry the whole public catalogue.
 */

export interface TaxonomyOption {
  value: string;
  label: string;
}

export interface TaxonomyLabels {
  cuisines: TaxonomyOption[];
  features: TaxonomyOption[];
  occasions: TaxonomyOption[];
  prices: TaxonomyOption[];
}

type Group = Record<string, string>;

function options(values: readonly string[], group: Group): TaxonomyOption[] {
  return values.map((value) => ({ value, label: group[value] ?? value }));
}

export function taxonomyLabels(locale: AdminLocale): TaxonomyLabels {
  const tx = (locale === "ru" ? ru : uz).Taxonomy;
  return {
    cuisines: options(CUISINES, tx.cuisine as Group),
    features: options(FEATURES, tx.feature as Group),
    occasions: options(OCCASIONS, tx.occasion as Group),
    prices: options(["1", "2", "3", "4"], tx.price as Group),
  };
}
