/** A restaurant we only know from open data: people call it, they cannot book online yet. */
export interface Listing {
  id: string;
  name: string;
  /** Other spellings, for search. */
  aliases: string[];
  /** What the sources call the food ("sushi", "korean"), for search. */
  tags: string[];
  /** Key in `Taxonomy.district`. */
  district: string;
  address: string | null;
  lat: number;
  lon: number;
  /** Keys in `Taxonomy.cuisine`. */
  cuisines: string[];
  /** "09:00–23:00" when the same every day, "24/7", or null when unknown. */
  hours: string | null;
  /** Instagram user name. */
  instagram: string | null;
  /** E.164. Never sent with the list: it is shown on request, so requests can be counted. */
  phone: string;
}

/** What the page gets. */
export type PublicListing = Omit<Listing, "phone" | "aliases" | "tags">;
