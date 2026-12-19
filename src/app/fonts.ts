import { Onest } from "next/font/google";

/** One family for the whole product: Latin for Uzbek, Cyrillic for Russian. */
export const onest = Onest({
  subsets: ["latin", "cyrillic"],
  variable: "--font-onest",
  display: "swap",
});
