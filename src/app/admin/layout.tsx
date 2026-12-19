import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AdminRoot } from "@/components/admin/shell/AdminRoot";
import { AdminBootScreen } from "@/components/admin/shell/AdminBootScreen";
import { TelegramWebAppProvider } from "@/components/telegram/TelegramWebAppProvider";
import { onest } from "../fonts";
import "../globals.css";
import "./admin.css";

/**
 * Root layout of the staff app (a separate root from the public `[locale]`
 * site; /admin is excluded from the locale middleware in src/proxy.ts).
 * The session is read inside <Suspense> (Cache Components): the shell is
 * static, the signed-in part streams in.
 */

export const metadata: Metadata = {
  title: "Joyband Staff",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#eef0e7",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="uz" className={onest.variable}>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <TelegramWebAppProvider>
          <Suspense fallback={<AdminBootScreen />}>
            <AdminRoot>{children}</AdminRoot>
          </Suspense>
        </TelegramWebAppProvider>
      </body>
    </html>
  );
}
