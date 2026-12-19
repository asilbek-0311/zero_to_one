import { CalendarDays, ChevronDown, Clock3, Search, UsersRound, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { DiscoveryFilters } from "@/lib/restaurants/params";
import { BTN } from "../../ui/styles";

export interface DateOption {
  value: string;
  label: string;
}

interface SearchFormProps {
  locale: string;
  filters: DiscoveryFilters;
  dates: readonly DateOption[];
  maxParty?: number;
}

const TIMES = ["12:00", "13:00", "14:00", "18:00", "19:00", "20:00", "21:00", "22:00"];

const input =
  "size-full min-h-15 cursor-pointer appearance-none truncate rounded-field bg-tile pt-5 pr-9 pb-1 pl-12 text-[15px] font-semibold text-ink outline-none transition-[background-color,box-shadow] hover:bg-tile-strong focus-visible:bg-surface focus-visible:shadow-[inset_0_0_0_2px_var(--color-plum)]";

/** A field with its label inside: small label on top, the value under it. */
function Field({ id, label, Icon, select = false, className = "", children }: { id: string; label: string; Icon: LucideIcon; select?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`relative ${className}`}>
      <Icon aria-hidden size={20} strokeWidth={2.2} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink" />
      <label htmlFor={id} className="pointer-events-none absolute top-2.5 left-12 text-xs font-medium text-muted">
        {label}
      </label>
      {children}
      {select && <ChevronDown aria-hidden size={18} strokeWidth={2.2} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />}
    </div>
  );
}

/**
 * Plain GET form: works without JavaScript, and every filter lands in the URL
 * so a search can be shared (SPEC 5.2).
 */
export async function SearchForm({ locale, filters, dates, maxParty = 12 }: SearchFormProps) {
  const t = await getTranslations("Home");
  const tc = await getTranslations("Common");
  return (
    <form
      role="search"
      action={`/${locale}`}
      method="get"
      className="grid grid-cols-2 gap-2.5 rounded-lg bg-surface p-3 shadow-float md:p-4 lg:grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,1fr))_auto]"
    >
      <Field id="q" label={t("searchLabel")} Icon={Search} className="col-span-2 lg:col-span-1">
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          maxLength={80}
          autoComplete="off"
          placeholder={t("searchPlaceholder")}
          className={`${input} cursor-text pr-4 placeholder:font-normal placeholder:text-muted`}
        />
      </Field>

      <fieldset className="contents">
        <legend className="sr-only">{t("whenWho")}</legend>
        <Field id="date" label={t("date")} Icon={CalendarDays} select className="col-span-2 sm:col-span-1">
          <select id="date" name="date" defaultValue={filters.date ?? dates[0]?.value} className={input}>
            {dates.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="time" label={t("time")} Icon={Clock3} select>
          <select id="time" name="time" defaultValue={filters.time ?? ""} className={`${input} tabular`}>
            <option value="">{t("anyTime")}</option>
            {TIMES.map((time) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </select>
        </Field>
        <Field id="party" label={t("party")} Icon={UsersRound} select>
          <select id="party" name="party" defaultValue={String(filters.party)} className={`${input} tabular`}>
            {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {tc("guests", { count: n })}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      {filters.cuisine && <input type="hidden" name="cuisine" value={filters.cuisine} />}
      {filters.price && <input type="hidden" name="price" value={filters.price} />}

      <button type="submit" className={`${BTN.accent} col-span-2 min-h-15 sm:col-span-1 lg:px-9`}>
        {t("submit")}
      </button>
    </form>
  );
}
