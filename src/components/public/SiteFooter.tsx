import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter({ showDemoNote }: { showDemoNote: boolean }) {
  const t = useTranslations("Footer");
  return (
    <footer className="mt-24 bg-plum text-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr] md:px-8">
        <div className="flex flex-col gap-3">
          <span className="tracking-tight text-4xl leading-none font-semibold">Joyband</span>
          <p className="max-w-md text-sm leading-relaxed text-white/80">{t("tagline")}</p>
          {showDemoNote && (
            <p className="mt-2 inline-flex w-fit rounded-full border border-orchid/50 px-3 py-1 text-xs text-orchid-soft">
              {t("demoNote")}
            </p>
          )}
        </div>
        <nav aria-label={t("legal")} className="flex flex-col gap-1 md:items-end">
          <Link
            href="/privacy"
            className="flex min-h-11 items-center text-sm text-white underline-offset-4 hover:text-white hover:underline focus-visible:outline-orchid"
          >
            {t("privacy")}
          </Link>
          <Link
            href="/terms"
            className="flex min-h-11 items-center text-sm text-white underline-offset-4 hover:text-white hover:underline focus-visible:outline-orchid"
          >
            {t("terms")}
          </Link>
          <span className="mt-4 text-xs text-white/60">© Joyband · Toshkent</span>
        </nav>
      </div>
    </footer>
  );
}
