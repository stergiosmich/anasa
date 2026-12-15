/** Today's date in Greece, yyyy-mm-dd. All users are in Europe/Athens for now. */
export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Athens" }).format(now);
}
