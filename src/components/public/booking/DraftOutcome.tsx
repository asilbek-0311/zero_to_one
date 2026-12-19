"use client";

import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import { BookingTicket } from "@/components/public/BookingTicket";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";
import { AddToCalendarLink } from "../AddToCalendarLink";
import type { DraftInfo } from "./types";
import { useLiveApproval } from "./useDraftStatus";

interface DraftDoneProps {
  confirmed: boolean;
  draft: DraftInfo;
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
  lat?: number | null;
  lng?: number | null;
  onRestart?: () => void;
}

/**
 * The booking went through: requested (restaurant decides) or confirmed.
 * When `requested`, keeps polling softly in the background so the ticket
 * flips to lime "Approved" live the moment staff confirm it.
 */
export function DraftDone({ confirmed, draft, slug, restaurantName, address, phone, lat, lng, onRestart }: DraftDoneProps) {
  const t = useTranslations("Booking");
  const tc = useTranslations("Common");
  const webApp = useMiniApp().webApp;

  const liveStatus = useLiveApproval(draft.bookingId, confirmed ? "confirmed" : "requested", () => {
    webApp?.HapticFeedback?.notificationOccurred("success");
  });

  if (liveStatus === "failed" && onRestart) {
    return <DraftEnded expired={false} onRestart={onRestart} />;
  }

  const isConfirmed = liveStatus === "confirmed";

  return (
    <div className="animate-rise" role="status">
      <BookingTicket
        bookingId={draft.bookingId}
        status={isConfirmed ? "confirmed" : "requested"}
        restaurantName={restaurantName}
        time={draft.time}
        dateLabel={draft.dateLabel}
        startsAtIso={draft.startsAt}
        guestsLabel={tc("guests", { count: draft.partySize })}
        guestName={draft.guestName}
        address={address}
        phone={phone}
        lat={lat}
        lng={lng}
        headline={isConfirmed ? t("done.confirmedTitle") : t("done.requestedTitle")}
        subcopy={isConfirmed ? t("done.confirmedBody") : t("done.requestedBody")}
        surface="card"
        actions={
          <>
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
              className={`${BTN.white} w-full`}
            />
          </>
        }
      />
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
