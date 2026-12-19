import type { LocalizedPerk } from "@/db/schema/restaurants";
import type { BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";

export type TableShape = "round" | "rect";

export interface SeedTable {
  label: string;
  /** Zone name; must match a zone of the branch. */
  zone: string;
  seatsMin: number;
  seatsMax: number;
  shape: TableShape;
  /** Floor-plan position on a 0-1000 grid. */
  x: number;
  y: number;
}

export interface SeedBranch {
  name: string;
  slug: string;
  district: string;
  addressUz: string;
  addressRu: string;
  addressEn: string;
  lat: number;
  lng: number;
  phone: string;
  instagram: string;
  cuisines: string[];
  features: string[];
  occasions: string[];
  priceLevel: 1 | 2 | 3 | 4;
  avgBillUzs: number;
  hours: OpeningHours;
  perks: Record<string, LocalizedPerk>;
  bookingSettings: Partial<BookingSettings>;
  aboutUz: string;
  aboutRu: string;
  aboutEn: string;
  dressCode?: string;
  rating: string;
  zones: string[];
  tables: SeedTable[];
}

export interface SeedRestaurant {
  name: string;
  slug: string;
  descriptionUz: string;
  descriptionRu: string;
  descriptionEn: string;
  branches: SeedBranch[];
}
