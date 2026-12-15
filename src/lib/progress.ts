import { addDays } from "@/lib/coach";

// Weekly / monthly summaries for the progress page. Pure functions over plain rows.

export interface RunRow { date: string; durationSec: number; distanceKm: number; avgHr: number | null }
export interface PlanRow { date: string; done: boolean }

export interface Period {
  key: string;
  label: string;
  longLabel: string;
  runs: number;
  minutes: number;
  km: number;
  avgHr: number | null;
  planned: number;
  done: number;
}

const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return addDays(iso, -((d.getUTCDay() + 6) % 7));
};

const MONTHS = ["Ιαν", "Φεβ", "Μαρ", "Απρ", "Μάι", "Ιουν", "Ιουλ", "Αυγ", "Σεπ", "Οκτ", "Νοε", "Δεκ"];

function labels(key: string, mode: "week" | "month") {
  if (mode === "month") {
    const m = Number(key.slice(5, 7)) - 1;
    return { label: MONTHS[m]!, longLabel: `${MONTHS[m]} ${key.slice(0, 4)}` };
  }
  const end = addDays(key, 6);
  const d = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
  return { label: d(key), longLabel: `Εβδομάδα ${d(key)} – ${d(end)}` };
}

/** The last `count` periods up to the one containing `today`, oldest first, including empty ones. */
export function periods(runs: RunRow[], plan: PlanRow[], mode: "week" | "month", today: string, count = 12): Period[] {
  const keyOf = (iso: string) => (mode === "week" ? mondayOf(iso) : iso.slice(0, 7));
  const keys: string[] = [];
  let k = keyOf(today);
  for (let i = 0; i < count; i++) {
    keys.unshift(k);
    k = mode === "week" ? addDays(k, -7) : keyOf(addDays(`${k}-01`, -1));
  }
  const map = new Map(keys.map((key) => [key, { key, ...labels(key, mode), runs: 0, minutes: 0, km: 0, hrSum: 0, hrN: 0, planned: 0, done: 0 }]));
  for (const r of runs) {
    const p = map.get(keyOf(r.date));
    if (!p) continue;
    p.runs++; p.minutes += r.durationSec / 60; p.km += r.distanceKm;
    if (r.avgHr) { p.hrSum += r.avgHr; p.hrN++; }
  }
  for (const s of plan) {
    const p = map.get(keyOf(s.date));
    if (!p || s.date > today) continue;
    p.planned++;
    if (s.done) p.done++;
  }
  return [...map.values()].map(({ hrSum, hrN, ...p }) => ({
    ...p, minutes: Math.round(p.minutes), km: Math.round(p.km * 10) / 10, avgHr: hrN ? Math.round(hrSum / hrN) : null,
  }));
}

export const paceText = (durationSec: number, km: number) => {
  if (km <= 0) return "—";
  const s = Math.round(durationSec / km);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}/χλμ`;
};
