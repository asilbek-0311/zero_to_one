import { LogoMark } from "@/components/ui/Logo";

/** Static first paint while the session loads. No text: the locale is not known yet. */
export function AdminBootScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
      <LogoMark className="admin-pulse size-16 text-3xl" />
    </div>
  );
}
