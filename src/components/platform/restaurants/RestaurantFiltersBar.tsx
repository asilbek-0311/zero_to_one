import Link from "next/link";
import { BUTTON, INPUT, cx } from "@/components/admin/ui/styles";
import type { PlatformTranslator } from "@/lib/platform/i18n";
import { RESTAURANT_STATUSES, type RestaurantFilters } from "@/lib/platform/types";

const SELECT = cx(INPUT, "w-auto min-w-36 pr-8 text-sm");

/** Plain GET form: filters live in the URL, work without JavaScript and can be shared. */
export function RestaurantFiltersBar({ filters, t }: { filters: RestaurantFilters; t: PlatformTranslator }) {
  const active = Boolean(filters.status || filters.demo || filters.q);
  return (
    <form
      method="get"
      action="/platform"
      role="search"
      className="flex flex-wrap items-end gap-2 rounded-lg border border-hairline bg-cream/60 p-3"
    >
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
        <span className="sr-only">{t("list.search")}</span>
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          placeholder={t("list.searchPlaceholder")}
          className={cx(INPUT, "text-sm")}
          maxLength={80}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
        {t("list.filterStatus")}
        <select name="status" defaultValue={filters.status ?? ""} className={SELECT}>
          <option value="">{t("list.all")}</option>
          {RESTAURANT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
        {t("list.filterDemo")}
        <select name="demo" defaultValue={filters.demo ?? ""} className={SELECT}>
          <option value="">{t("list.all")}</option>
          <option value="hide">{t("list.demoHide")}</option>
          <option value="only">{t("list.demoOnly")}</option>
        </select>
      </label>
      <button type="submit" className={cx(BUTTON.secondary, "min-h-11")}>
        {t("list.apply")}
      </button>
      {active && (
        <Link href="/platform" className={BUTTON.ghost}>
          {t("list.reset")}
        </Link>
      )}
    </form>
  );
}
