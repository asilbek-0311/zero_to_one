import { getTranslations } from "next-intl/server";
import type { DiscoveryFilters } from "@/lib/restaurants/params";

export interface DateOption {
  value: string;
  label: string;
}

interface SearchFormProps {
  locale: string;
  filters: DiscoveryFilters;
  dates: readonly DateOption[];
  maxParty?: number;
  basePath?: string;
}

const TIMES = ["12:00", "13:00", "14:00", "18:00", "19:00", "20:00", "21:00", "22:00"];

const field =
  "h-12 w-full rounded-[14px] border border-hairline bg-surface px-3.5 text-[15px] text-ink transition-colors hover:border-green-600/50 focus-visible:border-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-800/25";
const label = "text-[11px] font-semibold tracking-[0.08em] text-muted uppercase";

/**
 * Plain GET form: works without JavaScript, and every filter lands in the URL
 * so a search can be shared (SPEC 5.2).
 */
export async function SearchForm({ locale, filters, dates, maxParty = 12, basePath = "/" }: SearchFormProps) {
  const t = await getTranslations("Home");
  const tc = await getTranslations("Common");
  const action = basePath === "/" ? `/${locale}` : `/${locale}${basePath}`;
  return (
    <form
      role="search"
      action={action}
      method="get"
      className="grid gap-3 rounded-[22px] border border-hairline bg-surface p-3 shadow-[0_18px_50px_-24px_rgb(12_43_34/0.45)] md:grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_auto] md:items-end md:p-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="q" className={label}>
          {t("searchLabel")}
        </label>
        <div className="relative">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            maxLength={80}
            autoComplete="off"
            placeholder={t("searchPlaceholder")}
            className={`${field} pl-10`}
          />
        </div>
      </div>

      <fieldset className="contents">
        <legend className="sr-only">{t("whenWho")}</legend>
        <div className="grid grid-cols-2 gap-3 md:contents">
          <div className="col-span-2 flex flex-col gap-1.5">
            <label htmlFor="date" className={label}>
              {t("date")}
            </label>
            <select id="date" name="date" defaultValue={filters.date ?? dates[0]?.value} className={field}>
              {dates.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="time" className={label}>
              {t("time")}
            </label>
            <select id="time" name="time" defaultValue={filters.time ?? ""} className={`${field} tabular`}>
              <option value="">{t("anyTime")}</option>
              {TIMES.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="party" className={label}>
              {t("party")}
            </label>
            <select id="party" name="party" defaultValue={String(filters.party)} className={`${field} tabular`}>
              {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {tc("guests", { count: n })}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      {filters.cuisine && <input type="hidden" name="cuisine" value={filters.cuisine} />}
      {filters.price && <input type="hidden" name="price" value={filters.price} />}

      <button
        type="submit"
        className="h-12 rounded-[14px] bg-green-800 px-6 text-[15px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-green-950 active:scale-[0.98]"
      >
        {t("submit")}
      </button>
    </form>
  );
}
