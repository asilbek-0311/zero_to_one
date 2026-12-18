/** Demo restaurants are listed only when SHOW_DEMO=true (SPEC 10). */
export function showDemo(): boolean {
  return process.env.SHOW_DEMO === "true";
}
