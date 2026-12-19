import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AdminRoot } from "@/components/admin/shell/AdminRoot";
import { AdminBootScreen } from "@/components/admin/shell/AdminBootScreen";
import { cormorant, inter } from "../fonts";
import "../globals.css";
import "./admin.css";

/**
 * Root layout of the staff app (a separate root from the public `[locale]`
 * site; /admin is excluded from the locale middleware in src/proxy.ts).
 * The session is read inside <Suspense> (Cache Components): the shell is
 * static, the signed-in part streams in.
 */

export const metadata: Metadata = {
  title: "Joyband · Staff",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#faf7f0",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="uz" className={`${inter.variable} ${cormorant.variable}`}>
      <body className="min-h-dvh bg-ivory font-sans text-ink antialiased">
        <Suspense fallback={<AdminBootScreen />}>
          <AdminRoot>{children}</AdminRoot>
        </Suspense>
      </body>
    </html>
  );
}
