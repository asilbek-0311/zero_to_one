/** Neutral loading shape for admin pages. */
export function PageSkeleton() {
  return (
    <div className="flex w-full flex-col gap-4 p-6" aria-busy="true">
      <div className="h-8 w-64 animate-pulse rounded-md bg-tile-strong" />
      <div className="h-4 w-40 animate-pulse rounded-md bg-tile-strong" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}

export function FloorSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-1 gap-4 px-3 pb-3 md:px-4 md:pb-4" aria-busy="true">
      <div className="hidden w-84 shrink-0 flex-col gap-2 rounded-lg bg-surface p-3 md:flex">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-18 animate-pulse rounded-md bg-tile" />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-3">
        <div className="h-12 w-full max-w-lg animate-pulse rounded-full bg-surface" />
        <div className="flex-1 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
