/** Static first paint while the session loads. No text: the locale is not known yet. */
export function AdminBootScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
      <div className="admin-pulse flex size-12 items-center justify-center rounded-md bg-green-800 text-xl font-bold text-white">
        J
      </div>
    </div>
  );
}
