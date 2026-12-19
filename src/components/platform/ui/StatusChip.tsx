import { Chip } from "@/components/admin/ui/Chip";
import type { ChipTone } from "@/components/admin/ui/styles";
import type { RestaurantStatus } from "@/lib/platform/types";

export const STATUS_TONE: Record<RestaurantStatus, ChipTone> = {
  draft: "quiet",
  published: "success",
  hidden: "warning",
};

const DOT: Record<RestaurantStatus, string> = {
  draft: "bg-muted/60",
  published: "bg-success",
  hidden: "bg-warning",
};

/** Status with a dot and a word (never colour alone). */
export function StatusChip({ status, label }: { status: RestaurantStatus; label: string }) {
  return (
    <Chip tone={STATUS_TONE[status]} className="gap-1.5">
      <span aria-hidden className={`size-1.5 rounded-full ${DOT[status]}`} />
      {label}
    </Chip>
  );
}
