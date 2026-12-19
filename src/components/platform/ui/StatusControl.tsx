"use client";

import { useTranslations } from "next-intl";
import { cx } from "@/components/admin/ui/styles";
import { setBranchStatusAction } from "@/lib/platform/actions/branches";
import { setRestaurantStatusAction } from "@/lib/platform/actions/restaurants";
import { RESTAURANT_STATUSES, type RestaurantStatus } from "@/lib/platform/types";
import { usePlatformAction } from "./PlatformToast";

interface Props {
  kind: "restaurant" | "branch";
  id: string;
  status: RestaurantStatus;
}

const ACTIVE: Record<RestaurantStatus, string> = {
  draft: "bg-surface text-ink shadow-[0_1px_3px_rgba(20,33,28,0.14)]",
  published: "bg-success text-white shadow-[0_1px_3px_rgba(20,33,28,0.2)]",
  hidden: "bg-warning text-white shadow-[0_1px_3px_rgba(20,33,28,0.2)]",
};

/** Segmented draft / published / hidden switch. One tap changes the public listing. */
export function StatusControl({ kind, id, status }: Props) {
  const t = useTranslations("Platform");
  const { run, pending } = usePlatformAction();
  const action = kind === "restaurant" ? setRestaurantStatusAction : setBranchStatusAction;

  return (
    <div role="radiogroup" aria-label={t("statusControl.label")} className="inline-flex rounded-md bg-cream p-1">
      {RESTAURANT_STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={s === status}
          disabled={pending}
          onClick={() => s !== status && run(() => action({ id, status: s }), { success: t(`statusControl.done.${s}`) })}
          className={cx(
            "min-h-10 rounded-sm px-3.5 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 disabled:cursor-wait",
            s === status ? ACTIVE[s] : "text-muted hover:text-ink",
          )}
        >
          {t(`status.${s}`)}
        </button>
      ))}
    </div>
  );
}
