"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUTTON, cx } from "@/components/admin/ui/styles";
import { deleteBranchAction } from "@/lib/platform/actions/branches";
import { deleteRestaurantAction } from "@/lib/platform/actions/restaurants";
import { usePlatformAction } from "./PlatformToast";

interface DeleteEntityButtonProps {
  kind: "restaurant" | "branch";
  id: string;
  redirectTo: string;
}

/** Two-tap permanent delete with redirect. Server refuses if active bookings exist. */
export function DeleteEntityButton({ kind, id, redirectTo }: DeleteEntityButtonProps) {
  const t = useTranslations(`Platform.${kind}`);
  const router = useRouter();
  const { run, pending } = usePlatformAction();
  const [armed, setArmed] = useState(false);

  const onClick = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    run(
      () =>
        kind === "restaurant"
          ? deleteRestaurantAction({ restaurantId: id })
          : deleteBranchAction({ branchId: id }),
      {
        success: t("deleted"),
        onDone: () => router.push(redirectTo),
      },
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={onClick}
        className={cx(BUTTON.danger, armed && "border-alert bg-alert text-white hover:bg-alert")}
      >
        {armed ? t("confirmDelete") : t("delete")}
      </button>
      {armed && (
        <button type="button" onClick={() => setArmed(false)} className={BUTTON.ghost}>
          {t("cancelDelete")}
        </button>
      )}
    </div>
  );
}
