import Link from "next/link";
import { getAdminLocale } from "@/lib/admin/access";
import { adminTranslator } from "@/lib/admin/i18n";
import { LogoutButton } from "../shell/LogoutButton";
import { BUTTON } from "../ui/styles";

/** One 403 for "no such branch" and "not yours", so branch slugs don't leak. */
export async function Forbidden() {
  const t = adminTranslator(await getAdminLocale());
  return (
    <main className="flex min-h-[70dvh] items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-start gap-4 rounded-lg border border-hairline bg-surface p-8">
        <span className="font-display text-6xl leading-none font-semibold text-gold">403</span>
        <h1 className="text-2xl font-bold">{t("forbidden.title")}</h1>
        <p className="text-sm leading-relaxed text-muted">{t("forbidden.body")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin" className={BUTTON.outline}>
            {t("forbidden.back")}
          </Link>
          <LogoutButton />
        </div>
      </div>
    </main>
  );
}
