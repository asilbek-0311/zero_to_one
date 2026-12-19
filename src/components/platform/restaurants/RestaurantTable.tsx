import Link from "next/link";
import { Chip } from "@/components/admin/ui/Chip";
import { ADMIN_TIME_ZONE, type AdminLocale } from "@/lib/admin/locales";
import type { PlatformTranslator } from "@/lib/platform/i18n";
import type { RestaurantRow } from "@/lib/platform/types";
import { StatusChip } from "../ui/StatusChip";
import { formatDay } from "../ui/format";

interface Props {
  rows: RestaurantRow[];
  t: PlatformTranslator;
  locale: AdminLocale;
  filtered: boolean;
}

const TH = "px-3 py-2.5 text-left text-xs font-semibold tracking-wide text-muted uppercase";
const TD = "px-3 py-3 align-middle";

/** Dense restaurant table. The whole name cell links to the detail page; numbers are tabular. */
export function RestaurantTable({ rows, t, locale, filtered }: Props) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-hairline-strong bg-surface p-8">
        <p className="font-display text-2xl font-semibold">{filtered ? t("list.emptyFiltered") : t("list.empty")}</p>
        <p className="text-sm text-muted">{filtered ? t("list.emptyFilteredHint") : t("list.emptyHint")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="sr-only">{t("list.title")}</caption>
        <thead className="border-b border-hairline bg-cream/50">
          <tr>
            <th scope="col" className={TH}>
              {t("list.colName")}
            </th>
            <th scope="col" className={TH}>
              {t("list.colStatus")}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {t("list.colBranches")}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {t("list.colOwners")}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {t("list.colCreated")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="group border-b border-hairline last:border-0 hover:bg-ivory">
              <td className={TD}>
                <Link
                  href={`/platform/r/${r.id}`}
                  className="flex flex-col gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-green-800"
                >
                  <span className="flex items-center gap-2 font-semibold group-hover:text-green-800">
                    {r.name}
                    {r.isDemo && <Chip tone="clearing">{t("list.demoBadge")}</Chip>}
                  </span>
                  <span className="font-mono text-xs text-muted">{r.slug}</span>
                </Link>
              </td>
              <td className={TD}>
                <StatusChip status={r.status} label={t(`status.${r.status}`)} />
              </td>
              <td className={`${TD} text-right font-semibold tabular-nums`}>
                {r.branchCount === 0 ? <span className="text-muted">0</span> : r.branchCount}
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                {r.ownerCount === 0 ? (
                  <Chip tone="warning">{t("list.noOwner")}</Chip>
                ) : (
                  <span className="font-semibold">{r.ownerCount}</span>
                )}
              </td>
              <td className={`${TD} text-right whitespace-nowrap text-muted tabular-nums`}>
                {formatDay(r.createdAt, locale, ADMIN_TIME_ZONE)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
