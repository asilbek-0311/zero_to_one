import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function RestaurantNotFound() {
  const t = useTranslations("Restaurant");
  return (
    <main className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-5 py-20 md:px-8">
      <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">404</p>
      <h1 className="font-display text-5xl leading-none font-semibold text-green-950">{t("notFound")}</h1>
      <Link
        href="/"
        className="flex h-12 items-center gap-2 rounded-[14px] bg-green-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-green-950"
      >
        <span aria-hidden="true">←</span> {t("back")}
      </Link>
    </main>
  );
}
