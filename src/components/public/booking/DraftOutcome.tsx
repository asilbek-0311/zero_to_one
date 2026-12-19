"use client";

import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";
import { AddToCalendarLink } from "../AddToCalendarLink";
import type { DraftInfo } from "./types";

interface DraftDoneProps {
  confirmed: boolean;
  draft: DraftInfo;
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
}

/** The booking went through: requested (restaurant decides) or confirmed. */
export function DraftDone({ confirmed, draft, slug, restaurantName, address, phone }: DraftDoneProps) {
  const t = useTranslations("Booking");
  const tc = useTranslations("Common");
  return (
    <div className="flex animate-rise flex-col gap-6" role="status">
      <div className="flex flex-col items-center rounded-lg bg-lime px-5 pt-6 pb-6 text-center">
        <Object3D name={confirmed ? "table" : "bell"} sizes="240px" className={confirmed ? "w-56" : "w-40"} />
        <h3 className="type-h2 mt-5">{confirmed ? t("done.confirmedTitle") : t("done.requestedTitle")}</h3>
        <p className="mt-2 text-[15px] leading-snug font-semibold text-ink-2">
          {restaurantName}
          <br />
          {draft.summary}
        </p>
      </div>
      <p className="text-base leading-relaxed text-muted">{confirmed ? t("done.confirmedBody") : t("done.requestedBody")}</p>
      <div className="flex flex-col gap-2.5">
        <Link href="/me" className={`${BTN.primary} w-full`}>
          {t("done.myBookings")}
        </Link>
        <AddToCalendarLink
          event={{
            uid: draft.bookingId,
            summary: t("calendarTitle", { name: restaurantName }),
            location: address,
            description: [tc("guests", { count: draft.partySize }), phone].filter(Boolean).join(", "),
            startsAt: draft.startsAt,
            endsAt: draft.endsAt,
          }}
          filename={`joyband-${slug}.ics`}
          label={t("done.addToCalendar")}
          className={`${BTN.soft} w-full`}
        />
      </div>
    </div>
  );
}

/** The hold ran out or the slot is gone (`expired`), or the restaurant refused (`failed`). */
export function DraftEnded({ expired, onRestart }: { expired: boolean; onRestart: () => void }) {
  const t = useTranslations("Booking");
  return (
    <div className="flex animate-rise flex-col gap-5" role="alert">
      <div className="flex justify-center rounded-lg bg-tile py-7">
        <Object3D name="plate" sizes="220px" className="w-52" />
      </div>
      <div>
        <h3 className="type-h2">{expired ? t("expired.title") : t("failed.title")}</h3>
        <p className="mt-2 text-base leading-relaxed text-muted">{expired ? t("expired.body") : t("failed.body")}</p>
      </div>
      <button type="button" onClick={onRestart} className={`${BTN.primary} w-full`}>
        {t("expired.again")}
      </button>
    </div>
  );
}
