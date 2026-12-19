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
  draft: "bg-tile-strong text-ink",
  published: "bg-orchid text-ink",
  hidden: "bg-plum text-white",
};

/** Segmented draft / published / hidden switch. One tap changes the public listing. */
export function StatusControl({ kind, id, status }: Props) {
  const t = useTranslations("Platform");
  const { run, pending } = usePlatformAction();
  const action = kind === "restaurant" ? setRestaurantStatusAction : setBranchStatusAction;

  return (
    <div role="radiogroup" aria-label={t("statusControl.label")} className="inline-flex rounded-full bg-surface p-1">
      {RESTAURANT_STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={s === status}
          disabled={pending}
          onClick={() => s !== status && run(() => action({ id, status: s }), { success: t(`statusControl.done.${s}`) })}
          className={cx(
            "min-h-11 rounded-full px-4.5 text-sm font-semibold transition-[background-color,color] duration-150 disabled:cursor-wait",
            s === status ? ACTIVE[s] : "text-muted hover:text-ink",
          )}
        >
          {t(`status.${s}`)}
        </button>
      ))}
    </div>
  );
}
