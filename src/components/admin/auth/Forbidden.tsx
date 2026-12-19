import Link from "next/link";
import { Object3D } from "@/components/art/Object3D";
import { getAdminLocale } from "@/lib/admin/access";
import { adminTranslator } from "@/lib/admin/i18n";
import { LogoutButton } from "../shell/LogoutButton";
import { BUTTON } from "../ui/styles";

/** One 403 for "no such branch" and "not yours", so branch slugs don't leak. */
export async function Forbidden() {
  const t = adminTranslator(await getAdminLocale());
  return (
    <main className="flex min-h-[70dvh] items-center justify-center p-6">
      <div className="flex max-w-lg flex-col items-center gap-4 rounded-xl bg-surface p-8 text-center sm:p-12">
        <Object3D name="armchair" eager sizes="180px" className="mb-2 w-40" />
        <h1 className="type-h2">{t("forbidden.title")}</h1>
        <p className="text-base leading-relaxed text-muted">{t("forbidden.body")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href="/admin" className={BUTTON.outline}>
            {t("forbidden.back")}
          </Link>
          <LogoutButton />
        </div>
      </div>
    </main>
  );
}
