import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeroMosaic } from "./HeroMosaic";

/** Title screen of the site. The search card from <Discovery> overlaps its lower edge. */
export function Hero() {
  const t = useTranslations("Home");
  return (
    <section aria-labelledby="home-title" className="mx-auto max-w-[1240px] px-3 md:px-8">
      <div className="grid items-center gap-x-10 gap-y-8 overflow-hidden rounded-xl bg-plum px-5 pt-6 pb-20 text-white md:px-12 md:pt-12 md:pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pl-16">
        <HeroMosaic className="mx-auto w-full max-w-[34rem] lg:order-2 lg:max-w-none" />
        <div className="flex flex-col items-start gap-5 lg:order-1">
          <p className="flex items-center gap-2 rounded-full bg-plum-hi px-4 py-2 text-sm font-semibold">
            <MapPin aria-hidden size={17} strokeWidth={2.2} className="text-orchid" />
            {t("eyebrow")}
          </p>
          <h1 id="home-title" className="type-display">
            {t("headline")}
          </h1>
          <p className="max-w-md text-[17px] leading-relaxed text-white/80 md:text-lg">{t("subline")}</p>
        </div>
      </div>
    </section>
  );
}
