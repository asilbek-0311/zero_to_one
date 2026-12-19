import { Suspense } from "react";
import { BranchTabBar, BranchTopBar, TopBarSkeleton } from "@/components/admin/shell/BranchTopBar";

export const instant = false;

/** Branch shell: top bar (branch switcher, nav, clock, quick actions, account) over the page, with the menu at the bottom on phones. */
export default function BranchLayout({ children, params }: LayoutProps<"/admin/b/[branchSlug]">) {
  return (
    <div className="flex h-dvh min-h-[560px] flex-col">
      <Suspense fallback={<TopBarSkeleton />}>
        <BranchTopBar params={params} />
      </Suspense>
      <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>
      <Suspense fallback={null}>
        <BranchTabBar params={params} />
      </Suspense>
    </div>
  );
}
