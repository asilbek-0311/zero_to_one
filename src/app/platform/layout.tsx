import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AdminBootScreen } from "@/components/admin/shell/AdminBootScreen";
import { PlatformRoot } from "@/components/platform/shell/PlatformRoot";
import { TelegramWebAppProvider } from "@/components/telegram/TelegramWebAppProvider";
import { onest } from "../fonts";
import "../globals.css";
import "../admin/admin.css";

/**
 * Root layout of the platform admin (its own root, like /admin; /platform is
 * excluded from the locale middleware in src/proxy.ts). The session is read
 * inside <Suspense> (Cache Components): the shell is static, the gated part
 * streams in.
 */

export const metadata: Metadata = {
  title: "Joyband Platform",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#111210",
};

export default function PlatformLayout({ children }: LayoutProps<"/platform">) {
  return (
    <html lang="uz" className={onest.variable}>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <TelegramWebAppProvider>
          <Suspense fallback={<AdminBootScreen />}>
            <PlatformRoot>{children}</PlatformRoot>
          </Suspense>
        </TelegramWebAppProvider>
      </body>
    </html>
  );
}
