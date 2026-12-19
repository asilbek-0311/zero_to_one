import { MapPin } from "lucide-react";
import { HeroMosaic } from "./HeroMosaic";

interface HeroProps {
  /** Short line with the pin, e.g. the city. */
  eyebrow: string;
  title: string;
  subline: string;
}

/** Title screen of the home and city pages. The search card from <Discovery> overlaps its lower edge. */
export function Hero({ eyebrow, title, subline }: HeroProps) {
  return (
    <section aria-labelledby="home-title" className="mx-auto max-w-[1240px] px-3 md:px-8">
      <div className="grid items-center gap-x-10 gap-y-5 overflow-hidden rounded-xl bg-coal px-5 pt-5 pb-19 text-white sm:gap-y-8 sm:pb-20 md:px-12 md:pt-12 md:pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pl-16">
        <HeroMosaic className="mx-auto w-full max-w-[34rem] lg:order-2 lg:max-w-none" />
        <div className="flex flex-col items-start gap-4 sm:gap-5 lg:order-1">
          <p className="flex items-center gap-2 rounded-full bg-coal-hi max-sm:[@media(max-height:799px)]:hidden px-4 py-2 text-sm font-semibold">
            <MapPin aria-hidden size={17} strokeWidth={2.2} className="text-lime" />
            {eyebrow}
          </p>
          {/* Beside the picture the column is narrow and "ovqatlanamiz?" is long, so the size follows the column. */}
          <h1 id="home-title" className="type-display lg:text-[clamp(2.75rem,1.1rem+3.3vw,4.5rem)]">
            {title}
          </h1>
          <p className="max-w-md text-[17px] max-sm:hidden leading-relaxed text-white/80 md:text-lg">{subline}</p>
        </div>
      </div>
    </section>
  );
}
