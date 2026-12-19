import { Suspense } from "react";
import { Forbidden } from "@/components/admin/auth/Forbidden";
import { GuestsView } from "@/components/admin/guests/GuestsView";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { loadBranchAccess } from "@/lib/admin/access";
import { parseQueryParam } from "@/lib/admin/params";
import { GUEST_PAGE_SIZE, searchGuests } from "@/lib/admin/queries";

export const instant = false;

/** `/admin/b/[branchSlug]/guests`: the restaurant's guest book (notes, tags, allergies, visits). */
export default function GuestsPage(props: PageProps<"/admin/b/[branchSlug]/guests">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guests {...props} />
    </Suspense>
  );
}

async function Guests({ params, searchParams }: PageProps<"/admin/b/[branchSlug]/guests">) {
  const [{ branchSlug }, query] = await Promise.all([params, searchParams]);
  const access = await loadBranchAccess(branchSlug);
  if (!access) return <Forbidden />;
  const q = parseQueryParam(query.q);
  const guests = await searchGuests(access, q);
  return (
    <GuestsView
      branchId={access.branch.id}
      q={q}
      guests={guests}
      canSeeSpend={access.can.seeSpend}
      limited={guests.length >= GUEST_PAGE_SIZE}
    />
  );
}
