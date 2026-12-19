"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { updateGuest } from "@/lib/admin/actions/guests";
import { formatPhone, formatUzs } from "@/lib/admin/format";
import type { GuestRow } from "@/lib/admin/queries";
import { Fact, SlidePanel } from "../panel/SlidePanel";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";

interface Props {
  branchId: string;
  guest: GuestRow;
  onClose: () => void;
}

function parseTags(value: string): string[] {
  return [...new Set(value.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 12);
}

/** Guest card: visits, last visit, spend (with permission); hosts edit notes, allergies and tags. */
export function GuestPanel({ branchId, guest, onClose }: Props) {
  const t = useTranslations("Admin.guests");
  const format = useFormatter();
  const { run, pending } = useActionRunner();
  const [notes, setNotes] = useState(guest.notes ?? "");
  const [allergies, setAllergies] = useState(guest.allergies ?? "");
  const [tags, setTags] = useState(guest.tags.join(", "));

  return (
    <SlidePanel
      kicker={t("kicker")}
      title={guest.name}
      sub={guest.phone ? <a href={`tel:${guest.phone}`} className="font-medium text-green-800 hover:underline">{formatPhone(guest.phone)}</a> : undefined}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            run(() => updateGuest({ branchId, guestId: guest.id, notes, allergies, tags: parseTags(tags) }), {
              success: t("saved"),
            })
          }
          className={cx(BUTTON.primary, "w-full")}
        >
          {t("save")}
        </button>
      }
    >
      <div className={cx("grid gap-2", guest.spendUzs !== null ? "grid-cols-3" : "grid-cols-2")}>
        <Fact label={t("col.visits")} value={guest.visits} />
        <Fact
          label={t("col.lastVisit")}
          value={guest.lastVisitAt ? format.dateTime(guest.lastVisitAt, { day: "numeric", month: "short" }) : "–"}
        />
        {guest.spendUzs !== null && <Fact label={t("col.spend")} value={formatUzs(guest.spendUzs)} />}
      </div>
      <label className={LABEL}>
        {t("allergies")}
        <input value={allergies} onChange={(e) => setAllergies(e.target.value)} maxLength={500} className={cx(INPUT, allergies && "border-alert/50 bg-alert-soft/40")} />
      </label>
      <label className={LABEL}>
        {t("tags")}
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t("tagsPlaceholder")} className={INPUT} />
      </label>
      <label className={LABEL}>
        {t("notes")}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={5} maxLength={2000} className={cx(INPUT, "py-2 text-sm")} />
      </label>
    </SlidePanel>
  );
}
