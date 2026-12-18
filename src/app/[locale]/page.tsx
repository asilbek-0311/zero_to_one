import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";

export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Home");

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 py-10 md:px-8 md:py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-semibold tracking-wide text-gold-deep uppercase">Joyband</p>
        <h1 className="font-display text-5xl leading-none font-semibold text-green-950 md:text-7xl">
          {t("headline")}
        </h1>
        <p className="max-w-xl text-base text-muted">{t("subline")}</p>
      </header>

      <form role="search" className="flex max-w-xl flex-col gap-2" action="">
        <label htmlFor="q" className="text-xs font-semibold text-muted">
          {t("searchLabel")}
        </label>
        <input
          id="q"
          name="q"
          type="search"
          placeholder={t("searchPlaceholder")}
          className="h-12 rounded-md border border-hairline bg-surface px-4 text-base outline-none placeholder:text-muted focus-visible:border-green-800"
        />
      </form>

      <p className="rounded-lg border border-dashed border-hairline bg-cream px-5 py-8 text-center text-muted">
        {t("comingSoon")}
      </p>
    </main>
  );
}
