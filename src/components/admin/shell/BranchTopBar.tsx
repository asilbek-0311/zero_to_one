import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { requestNow } from "@/lib/admin/clock";
import { getAdminLocale, getCurrentUser, listAccessibleBranches, loadBranchAccess } from "@/lib/admin/access";
import { adminTranslator } from "@/lib/admin/i18n";
import { AccountMenu } from "./AccountMenu";
import { BranchSwitcher } from "./BranchSwitcher";
import { Clock } from "./Clock";
import { NavLinks, TabBar, type NavItem } from "./NavLinks";
import { QuickActions } from "./QuickActions";

interface Props {
  params: Promise<{ branchSlug: string }>;
}

async function loadShell(params: Props["params"]) {
  const { branchSlug } = await params;
  const access = await loadBranchAccess(branchSlug);
  if (!access) return null;
  const locale = await getAdminLocale();
  const t = adminTranslator(locale);
  const base = `/admin/b/${access.branch.slug}`;
  const nav: NavItem[] = [
    { icon: "floor", href: base, label: t("nav.floor"), exact: true },
    { icon: "bookings", href: `${base}/bookings`, label: t("nav.bookings") },
    { icon: "guests", href: `${base}/guests`, label: t("nav.guests") },
    ...(access.can.manage ? [{ icon: "settings" as const, href: `${base}/settings`, label: t("nav.settings") }] : []),
  ];
  return { access, locale, t, base, nav };
}

export async function BranchTopBar({ params }: Props) {
  const shell = await loadShell(params);
  if (!shell) return <TopBarSkeleton />;
  const { access, locale, t, base, nav } = shell;
  const [branches, user] = await Promise.all([listAccessibleBranches(access.ctx), getCurrentUser()]);
  const now = await requestNow();

  return (
    <header className="flex h-18 shrink-0 items-center gap-2 px-3 md:gap-3 md:px-4">
      <Link href="/admin" aria-label="Joyband" className="hidden rounded-md sm:block">
        <LogoMark className="size-11 text-xl" />
      </Link>
      <BranchSwitcher current={access.branch} branches={branches} />
      <NavLinks items={nav} />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Clock initial={now} />
        <QuickActions base={base} />
        <AccountMenu
          name={user?.name ?? ""}
          role={t(`roles.${access.role}`)}
          branchName={access.branch.name}
          locale={locale}
        />
      </div>
    </header>
  );
}

/** The phone menu under the page. */
export async function BranchTabBar({ params }: Props) {
  const shell = await loadShell(params);
  return shell ? <TabBar items={shell.nav} /> : null;
}

export function TopBarSkeleton() {
  return (
    <div className="flex h-18 shrink-0 items-center gap-3 px-3 md:px-4" aria-busy="true">
      <LogoMark className="size-11 text-xl" />
      <div className="h-12 w-44 animate-pulse rounded-md bg-tile-strong" />
    </div>
  );
}
