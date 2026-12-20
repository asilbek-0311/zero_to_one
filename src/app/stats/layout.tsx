import type { Metadata, Viewport } from "next";
import { onest } from "../fonts";
import "../globals.css";
import "../admin/admin.css";

/**
 * Root layout of the public `/stats` page: the numbers of `/platform/stats`
 * for partners and juries, without sign-in. Outside the locale middleware
 * (src/proxy.ts); the language comes from `?lang=`.
 */

export const metadata: Metadata = {
  title: "Joyband в цифрах",
  description: "Живая статистика Joyband: посетители, брони и рестораны.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#111210",
};

export default function PublicStatsLayout({ children }: LayoutProps<"/stats">) {
  return (
    <html lang="uz" className={onest.variable}>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
