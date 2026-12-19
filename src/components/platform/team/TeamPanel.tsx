"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Chip } from "@/components/admin/ui/Chip";
import { BUTTON, cx, type ChipTone } from "@/components/admin/ui/styles";
import { ADMIN_TIME_ZONE, resolveAdminLocale } from "@/lib/admin/locales";
import type { TeamData } from "@/lib/admin/queries";
import { inviteOwnerAction, revokeInviteAction, setMembershipStatusAction } from "@/lib/platform/actions/team";
import type { CreatedInvite, MemberStatus } from "@/lib/platform/types";
import { formatDateTime } from "../ui/format";
import { usePlatformAction } from "../ui/PlatformToast";
import { InviteLinkCard } from "./InviteLinkCard";

interface Props {
  restaurantId: string;
  team: TeamData;
  botConfigured: boolean;
}

const MEMBER_TONE: Record<MemberStatus, ChipTone> = { active: "success", invited: "warning", disabled: "quiet" };

/** Owner onboarding: one-time Telegram invite links, pending invites, and every member of the restaurant. */
export function TeamPanel({ restaurantId, team, botConfigured }: Props) {
  const t = useTranslations("Platform.team");
  const locale = resolveAdminLocale(useLocale());
  const { run, pending } = usePlatformAction();
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const branchName = new Map(team.branches.map((b) => [b.id, b.name]));
  const scope = (ids: readonly string[]) =>
    ids.length === 0 ? t("allBranches") : ids.map((id) => branchName.get(id) ?? "—").join(", ");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pending || !botConfigured}
            onClick={() =>
              run(() => inviteOwnerAction({ restaurantId }), { success: t("inviteCreated"), onDone: (d) => setCreated(d ?? null) })
            }
            className={BUTTON.primary}
          >
            {t("inviteOwner")}
          </button>
          <p className="max-w-md text-sm leading-relaxed text-muted">{botConfigured ? t("inviteHint") : t("botMissing")}</p>
        </div>
        {created && <InviteLinkCard invite={created} onClose={() => setCreated(null)} />}
      </div>

      <section aria-labelledby="pending-invites" className="flex flex-col gap-2">
        <h3 id="pending-invites" className="text-sm font-bold tracking-wide text-muted uppercase">
          {t("pendingTitle")} <span className="tabular-nums">· {team.invites.length}</span>
        </h3>
        {team.invites.length === 0 ? (
          <p className="text-sm text-muted">{t("noPending")}</p>
        ) : (
          <ul className="divide-y divide-hairline rounded-md border border-hairline bg-surface">
            {team.invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <Chip tone="warning">{t(`roles.${invite.role}`)}</Chip>
                <span className="text-sm">{scope(invite.branchIds)}</span>
                <span className="ml-auto text-xs text-muted tabular-nums">
                  {t("expires", { date: formatDateTime(invite.expiresAt, locale, ADMIN_TIME_ZONE) })}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => revokeInviteAction({ restaurantId, inviteId: invite.id }), { success: t("revoked") })}
                  className={cx(BUTTON.danger, "min-h-9")}
                >
                  {t("revoke")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="members" className="flex flex-col gap-2">
        <h3 id="members" className="text-sm font-bold tracking-wide text-muted uppercase">
          {t("membersTitle")} <span className="tabular-nums">· {team.members.length}</span>
        </h3>
        {team.members.length === 0 ? (
          <p className="rounded-md bg-warning-soft px-3 py-2 text-sm font-medium text-warning">{t("noMembers")}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="border-b border-hairline bg-cream/50 text-left text-xs font-semibold tracking-wide text-muted uppercase">
                <tr>
                  <th scope="col" className="px-3 py-2">{t("colName")}</th>
                  <th scope="col" className="px-3 py-2">{t("colRole")}</th>
                  <th scope="col" className="px-3 py-2">{t("colBranches")}</th>
                  <th scope="col" className="px-3 py-2">{t("colStatus")}</th>
                  <th scope="col" className="px-3 py-2"><span className="sr-only">{t("colActions")}</span></th>
                </tr>
              </thead>
              <tbody>
                {team.members.map((m) => (
                  <tr key={m.id} className={cx("border-b border-hairline last:border-0", m.status === "disabled" && "text-muted")}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold">{m.name}</span>
                      {m.telegramUsername && <span className="ml-2 text-xs text-muted">@{m.telegramUsername}</span>}
                    </td>
                    <td className="px-3 py-2.5">{t(`roles.${m.role}`)}</td>
                    <td className="px-3 py-2.5">{m.role === "owner" ? t("allBranches") : scope(m.branchIds)}</td>
                    <td className="px-3 py-2.5">
                      <Chip tone={MEMBER_TONE[m.status]}>{t(`memberStatus.${m.status}`)}</Chip>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () =>
                              setMembershipStatusAction({
                                restaurantId,
                                membershipId: m.id,
                                status: m.status === "disabled" ? "active" : "disabled",
                              }),
                            { success: t("updated") },
                          )
                        }
                        className={cx(m.status === "disabled" ? BUTTON.secondary : BUTTON.danger, "min-h-9")}
                      >
                        {m.status === "disabled" ? t("enable") : t("disable")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
