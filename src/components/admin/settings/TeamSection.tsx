"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { createStaffInviteAction, revokeStaffInviteAction, setMemberStatusAction } from "@/lib/admin/actions/team";
import type { TeamData } from "@/lib/admin/queries";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { useToast } from "../ui/Toast";
import { useActionRunner } from "../useActionRunner";
import { Section } from "./Section";

interface Props {
  branchId: string;
  currentUserId: string;
  team: TeamData;
}

/** Owner-only team management & Telegram deep-link invites (`invite_…`). */
export function TeamSection({ branchId, currentUserId, team }: Props) {
  const t = useTranslations("Admin.settings.team");
  const tr = useTranslations("Admin.roles");
  const format = useFormatter();
  const toast = useToast();
  const { run, pending } = useActionRunner();
  const [role, setRole] = useState<"host" | "manager">("host");
  const [allBranches, setAllBranches] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const branchName = (id: string) => team.branches.find((b) => b.id === id)?.name ?? "";
  const scopeLabel = (branchIds: readonly string[], memberRole: "owner" | "manager" | "host") => {
    if (memberRole === "owner" || branchIds.length === 0) return t("allBranches");
    return branchIds.map(branchName).filter(Boolean).join(", ") || t("allBranches");
  };

  async function copyLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.show(t("copied"));
    } catch {
      // Clipboard unavailable: input is already selectable.
    }
  }

  return (
    <Section id="team" title={t("title")} hint={t("hint")}>
      <div className="flex flex-col gap-5">
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-hairline">
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("col.member")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("col.role")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("col.scope")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("col.status")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold"><span className="sr-only">{t("col.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {team.members.map((m) => {
                const editable = m.role !== "owner" && m.userId !== currentUserId;
                const nextStatus = m.status === "disabled" ? "active" : "disabled";
                return (
                  <tr key={m.id} className={cx("border-b border-hairline/60 last:border-b-0", m.status === "disabled" && "text-muted")}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold">{m.name}</span>
                      {m.telegramUsername && <span className="ml-2 text-xs text-muted">@{m.telegramUsername}</span>}
                    </td>
                    <td className="px-3 py-2.5">{tr(m.role)}</td>
                    <td className="px-3 py-2.5 text-muted">{scopeLabel(m.branchIds, m.role)}</td>
                    <td className="px-3 py-2.5">
                      <Chip tone={m.status === "active" ? "success" : "quiet"}>{t(`status.${m.status}`)}</Chip>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {editable && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => setMemberStatusAction({ branchId, membershipId: m.id, status: nextStatus }),
                              { success: t(nextStatus === "disabled" ? "memberDisabled" : "memberEnabled") },
                            )
                          }
                          className={nextStatus === "disabled" ? BUTTON.danger : BUTTON.secondary}
                        >
                          {t(nextStatus === "disabled" ? "disable" : "enable")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form
          className="flex flex-col gap-3 rounded-lg border border-hairline bg-ivory p-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createStaffInviteAction({ branchId, role, allBranches }),
              {
                success: t("inviteCreated"),
                onDone: (data) => {
                  if (data?.url) setInviteUrl(data.url);
                },
              },
            );
          }}
        >
          <h3 className="text-sm font-bold">{t("inviteHeading")}</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={LABEL}>
              {t("col.role")}
              <select
                value={role}
                onChange={(e) => setRole(e.target.value === "manager" ? "manager" : "host")}
                className={INPUT}
              >
                <option value="host">{tr("host")}</option>
                <option value="manager">{tr("manager")}</option>
              </select>
            </label>
            <label className={LABEL}>
              {t("col.scope")}
              <select
                value={allBranches ? "all" : "this"}
                onChange={(e) => setAllBranches(e.target.value === "all")}
                className={INPUT}
              >
                <option value="this">{t("thisBranch")}</option>
                <option value="all">{t("allBranches")}</option>
              </select>
            </label>
            <div className="flex items-end">
              <button type="submit" disabled={pending} className={cx(BUTTON.primary, "w-full")}>
                {t("createLink")}
              </button>
            </div>
          </div>

          {inviteUrl && (
            <div className="mt-1 flex flex-col gap-2 rounded-md border border-green-800/30 bg-sage p-3">
              <p className="text-xs font-semibold text-green-800">{t("shareHint")}</p>
              <div className="flex flex-wrap gap-2">
                <input
                  readOnly
                  value={inviteUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={t("linkLabel")}
                  className={cx(INPUT, "min-w-0 flex-1 bg-surface text-xs")}
                />
                <button type="button" onClick={copyLink} className={BUTTON.outline}>
                  {t("copy")}
                </button>
              </div>
            </div>
          )}
        </form>

        {team.invites.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">{t("pendingInvites")}</h3>
            <ul className="flex flex-col gap-2">
              {team.invites.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone="warning">{tr(inv.role)}</Chip>
                    <span>{scopeLabel(inv.branchIds, inv.role)}</span>
                    <span className="text-xs text-muted">
                      {t("expires", { date: format.dateTime(inv.expiresAt, { day: "numeric", month: "short" }) })}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(() => revokeStaffInviteAction({ branchId, inviteId: inv.id }), { success: t("revoked") })
                    }
                    className={BUTTON.danger}
                  >
                    {t("revoke")}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}
