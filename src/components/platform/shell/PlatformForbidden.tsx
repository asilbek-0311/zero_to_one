import Link from "next/link";
import { Object3D } from "@/components/art/Object3D";
import { BUTTON } from "@/components/admin/ui/styles";
import type { AdminLocale } from "@/lib/admin/locales";
import { platformTranslator } from "@/lib/platform/i18n";
import { PlatformLogout } from "./PlatformLogout";

/** Signed in, but not a platform admin. Restaurant staff are pointed to /admin. */
export function PlatformForbidden({ locale }: { locale: AdminLocale }) {
  const t = platformTranslator(locale);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="flex max-w-lg flex-col items-center gap-4 rounded-xl bg-surface p-8 text-center sm:p-12">
        <Object3D name="armchair" eager sizes="180px" className="mb-2 w-40" />
        <h1 className="type-h2">{t("forbidden.title")}</h1>
        <p className="text-base leading-relaxed text-muted">{t("forbidden.body")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href="/admin" className={BUTTON.outline}>
            {t("forbidden.toAdmin")}
          </Link>
          <PlatformLogout />
        </div>
      </div>
    </main>
  );
}
