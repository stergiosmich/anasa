import type { IsoDate } from "./types";

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Day of week, 0 = Sunday. */
export function weekday(date: IsoDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Dates from `start` (inclusive) that fall on one of `runDays`, `count` of them. */
export function nextRunDates(start: IsoDate, runDays: number[], count: number): IsoDate[] {
  if (!runDays.length) throw new Error("Pick at least one run day");
  const out: IsoDate[] = [];
  for (let d = start; out.length < count; d = addDays(d, 1)) {
    if (runDays.includes(weekday(d))) out.push(d);
  }
  return out;
}
