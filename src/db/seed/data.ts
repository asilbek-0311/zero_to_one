import { bahorBistro } from "./data-bahor";
import { oltinDasturxon } from "./data-oltin";
import { zarafshonGrill } from "./data-zarafshon";
import type { SeedRestaurant } from "./types";

/** All names, addresses and phones are fictional. */
export const SEED_RESTAURANTS: readonly SeedRestaurant[] = [oltinDasturxon, zarafshonGrill, bahorBistro];
