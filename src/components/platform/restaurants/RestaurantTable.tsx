import Link from "next/link";
import { Object3D } from "@/components/art/Object3D";
import { Chip } from "@/components/admin/ui/Chip";
import type { AdminLocale } from "@/lib/admin/locales";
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

const TH = "px-4 py-3.5 text-left text-[13px] font-medium text-muted first:pl-6 last:pr-6";
const TD = "px-4 py-3.5 align-middle first:pl-6 last:pr-6";

/** Dense restaurant table. The whole name cell links to the detail page; numbers are tabular. */
export function RestaurantTable({ rows, t, locale, filtered }: Props) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl bg-surface p-10 text-center">
        <Object3D name="plate" sizes="200px" className="mb-3 w-44" />
        <p className="type-h2">{filtered ? t("list.emptyFiltered") : t("list.empty")}</p>
        <p className="text-[15px] text-muted">{filtered ? t("list.emptyFilteredHint") : t("list.emptyHint")}</p>
      </div>
    );
  }

  return (
    <div className="relative overflow-x-auto rounded-lg bg-surface">
      <table className="w-full min-w-[640px] border-collapse text-[15px]">
        <caption className="sr-only">{t("list.title")}</caption>
        <thead className="border-b border-line">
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
            <tr key={r.id} className="group border-b border-line last:border-0 hover:bg-tile">
              <td className={TD}>
                <Link
                  href={`/platform/r/${r.id}`}
                  className="flex flex-col gap-0.5 rounded-sm"
                >
                  <span className="flex items-center gap-2 font-bold group-hover:text-violet">
                    {r.name}
                    {r.isDemo && <Chip tone="clearing">{t("list.demoBadge")}</Chip>}
                  </span>
                  <span className="text-[13px] text-muted">{r.slug}</span>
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
                {formatDay(r.createdAt, locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
