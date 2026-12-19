/** A restaurant from open data: people call it, they cannot book online yet. */
export interface Listing {
  id: string;
  name: string;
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
}

/** With everything a guest may search by, in one spelling (see `searchKey`). */
export type SearchableListing = Listing & { searchText: string };
