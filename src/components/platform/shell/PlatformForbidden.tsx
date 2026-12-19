import Link from "next/link";
import { BUTTON } from "@/components/admin/ui/styles";
import type { AdminLocale } from "@/lib/admin/locales";
import { platformTranslator } from "@/lib/platform/i18n";
import { PlatformLogout } from "./PlatformLogout";

/** Signed in, but not a platform admin. Restaurant staff are pointed to /admin. */
export function PlatformForbidden({ locale }: { locale: AdminLocale }) {
  const t = platformTranslator(locale);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="flex max-w-md flex-col items-start gap-4 rounded-lg border border-line bg-surface p-8 shadow-[0_10px_30px_rgba(20,33,28,0.06)]">
        <span className="tracking-tight text-6xl leading-none font-semibold text-orchid">403</span>
        <h1 className="text-2xl font-bold">{t("forbidden.title")}</h1>
        <p className="text-sm leading-relaxed text-muted">{t("forbidden.body")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin" className={BUTTON.outline}>
            {t("forbidden.toAdmin")}
          </Link>
          <PlatformLogout />
        </div>
      </div>
    </main>
  );
}
