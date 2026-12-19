import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { Logo } from "../ui/Logo";
import { LocaleSwitcher, LocaleSwitcherFallback } from "./LocaleSwitcher";
import { HeaderTabs, HeaderTabsView } from "./NavTabs";

export function SiteHeader() {
  const t = useTranslations("Nav");
  return (
    <header className="bg-canvas md:sticky md:top-0 md:z-30">
      <div className="mx-auto grid h-18 max-w-[1240px] grid-cols-[auto_1fr_auto] items-center gap-4 px-5 md:h-22 md:grid-cols-[1fr_auto_1fr] md:px-8">
        <Link href="/" className="w-fit rounded-sm" aria-label={`Joyband, ${t("home")}`}>
          <Logo />
        </Link>
        <Suspense fallback={<HeaderTabsView pathname={null} />}>
          <HeaderTabs />
        </Suspense>
        <div className="col-start-3 justify-self-end">
          <Suspense fallback={<LocaleSwitcherFallback />}>
            <LocaleSwitcher />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
