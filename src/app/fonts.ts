import { Cormorant_Garamond, Inter } from "next/font/google";

// Latin for Uzbek/English, Cyrillic for Russian.
export const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

export const cormorant = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["600"],
  variable: "--font-cormorant",
  display: "swap",
});
