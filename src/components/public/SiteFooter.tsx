import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "../ui/Logo";

const link = "flex min-h-11 items-center rounded-sm text-[15px] font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline";

export function SiteFooter({ showDemoNote }: { showDemoNote: boolean }) {
  const t = useTranslations("Footer");
  return (
    <footer className="mx-auto mt-20 max-w-[1240px] px-5 pb-32 md:mt-28 md:px-8 md:pb-10">
      <div className="grid gap-8 rounded-xl bg-surface px-6 py-8 md:grid-cols-[1.4fr_1fr] md:px-12 md:py-12">
        <div className="flex flex-col items-start gap-4">
          <Logo />
          <p className="max-w-md text-[15px] leading-relaxed text-muted">{t("tagline")}</p>
          {showDemoNote && <p className="rounded-sm bg-tile px-4 py-2.5 text-sm text-ink-2">{t("demoNote")}</p>}
        </div>
        <nav aria-label={t("legal")} className="flex flex-col md:items-end">
          <Link href="/privacy" className={link}>
            {t("privacy")}
          </Link>
          <Link href="/terms" className={link}>
            {t("terms")}
          </Link>
          <span className="mt-3 text-sm text-muted">{t("copyright")}</span>
        </nav>
      </div>
    </footer>
  );
}
