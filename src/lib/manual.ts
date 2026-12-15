import type { Step, StepKind } from "@/lib/coach/types";

// Workouts the runner writes themselves (advanced mode). The editor keeps this structure so a
// workout can be opened again exactly as it was written; buildManualSteps flattens it into the
// same Step list the coach's sessions use, so the watch export and .fit file work the same way.
// Adapted from the first (Lovable) version of the app.

export type RowKind = Exclude<StepKind, never>;

export interface ManualRow {
  id: string;
  kind: RowKind;
  label: string;
  mode: "time" | "distance";
  /** "mm:ss" / "h:mm:ss" / minutes for time, km for distance. */
  amount: string;
  zone: "" | "1" | "2" | "3" | "4" | "5";
  /** "m:ss" per km, optional. */
  pace: string;
  paceSlow: string;
  hrMin: string;
  hrMax: string;
}

export interface ManualSection {
  id: string;
  label: string;
  role: "warmup" | "main" | "cooldown";
  repeats: number;
  /** Keep a trailing walk/rest after the last repeat. */
  recoveryAfterLast: boolean;
  rows: ManualRow[];
}

export interface ManualStructure { version: 1; sections: ManualSection[] }

export const ROW_KINDS: { value: RowKind; label: string }[] = [
  { value: "warmup", label: "Ζέσταμα" },
  { value: "run", label: "Τρέξιμο" },
  { value: "walk", label: "Περπάτημα" },
  { value: "rest", label: "Στάση" },
  { value: "cooldown", label: "Χαλάρωμα" },
];

export const ZONES = [
  { value: "1", label: "Z1 · Αποκατάσταση" },
  { value: "2", label: "Z2 · Χαλαρά" },
  { value: "3", label: "Z3 · Σταθερά" },
  { value: "4", label: "Z4 · Κατώφλι" },
  { value: "5", label: "Z5 · Διαστήματα" },
] as const;

const RPE_BY_ZONE: Record<number, [number, number]> = { 1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [7, 8], 5: [8, 9] };
const RPE_BY_KIND: Record<RowKind, [number, number]> = { warmup: [2, 3], run: [3, 5], walk: [1, 2], rest: [1, 1], cooldown: [1, 2] };
/** Used to estimate the duration of distance steps that have no pace target. */
const DEFAULT_PACE: Record<RowKind, number> = { warmup: 450, run: 420, walk: 600, rest: 600, cooldown: 480 };

export class ManualError extends Error {}

/** "25" = 25 min, "4:30" = 4 min 30 s, "1:05:00" = 1 h 5 min. */
export function parseTime(text: string): number {
  const t = text.trim().replace(",", ".");
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * 60);
  if (!/^\d+:\d{2}(:\d{2})?$/.test(t)) throw new ManualError("Γράψε τον χρόνο σαν λεπτά (25) ή mm:ss (4:30).");
  const parts = t.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) throw new ManualError("Τα λεπτά και τα δευτερόλεπτα πρέπει να είναι κάτω από 60.");
  return parts.reduce((a, n) => a * 60 + n, 0);
}

function parsePace(text: string): number {
  const t = text.trim();
  if (!/^\d{1,2}:\d{2}$/.test(t)) throw new ManualError("Γράψε τον ρυθμό σαν λεπτά:δευτερόλεπτα ανά χλμ, π.χ. 6:30.");
  const [m, s] = t.split(":").map(Number) as [number, number];
  if (s >= 60 || m < 2 || m > 20) throw new ManualError("Ο ρυθμός πρέπει να είναι από 2:00 έως 20:00 ανά χλμ.");
  return m * 60 + s;
}

function rowToStep(r: ManualRow, label: string): Step {
  const kind = r.kind;
  if (!r.amount.trim()) throw new ManualError("Συμπλήρωσε χρόνο ή απόσταση σε κάθε βήμα.");
  let pace: [number, number] | undefined;
  if (r.pace.trim() && kind !== "rest") {
    const fast = parsePace(r.pace);
    const slow = r.paceSlow.trim() ? parsePace(r.paceSlow) : fast;
    if (slow < fast) throw new ManualError("Ο αργός ρυθμός πρέπει να είναι ίσος ή μεγαλύτερος από τον γρήγορο.");
    pace = [fast, slow];
  }
  let hr: [number, number] | undefined;
  if ((r.hrMin.trim() || r.hrMax.trim()) && kind !== "rest") {
    const lo = Number(r.hrMin), hi = Number(r.hrMax || r.hrMin);
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 60 || hi > 230 || hi < lo) {
      throw new ManualError("Οι παλμοί πρέπει να είναι από 60 έως 230, ο μικρότερος πρώτα.");
    }
    hr = [lo, hi];
  }
  const zone = r.zone && kind !== "rest" ? (Number(r.zone) as Step["zone"]) : undefined;

  let durationSec: number;
  let distanceM: number | undefined;
  if (r.mode === "distance") {
    if (kind === "rest") throw new ManualError("Η στάση μετριέται μόνο σε χρόνο.");
    const km = Number(r.amount.trim().replace(",", "."));
    if (!Number.isFinite(km) || km <= 0 || km > 100) throw new ManualError("Η απόσταση είναι σε χλμ, π.χ. 0.4 ή 5.");
    distanceM = Math.round(km * 1000);
    const secPerKm = pace ? (pace[0] + pace[1]) / 2 : DEFAULT_PACE[kind];
    durationSec = Math.round(km * secPerKm);
  } else {
    durationSec = parseTime(r.amount);
    if (durationSec <= 0 || durationSec > 6 * 3600) throw new ManualError("Ο χρόνος κάθε βήματος πρέπει να είναι έως 6 ώρες.");
  }

  return {
    kind, durationSec, targetRpe: zone ? RPE_BY_ZONE[zone]! : RPE_BY_KIND[kind], label,
    ...(distanceM ? { distanceM } : {}), ...(pace ? { pace } : {}), ...(hr ? { hr } : {}), ...(zone ? { zone } : {}),
  };
}

/** Flattens the sections into steps, expanding repeats. Throws ManualError with a Greek message. */
export function buildManualSteps(structure: ManualStructure): Step[] {
  if (!structure.sections.some((s) => s.rows.some((r) => r.kind === "run"))) {
    throw new ManualError("Πρόσθεσε τουλάχιστον ένα βήμα τρεξίματος.");
  }
  const steps: Step[] = [];
  for (const section of structure.sections) {
    if (!section.rows.length) throw new ManualError(`Η ενότητα «${section.label}» δεν έχει βήματα.`);
    if (!Number.isInteger(section.repeats) || section.repeats < 1 || section.repeats > 50) {
      throw new ManualError("Οι επαναλήψεις πρέπει να είναι από 1 έως 50.");
    }
    for (let rep = 1; rep <= section.repeats; rep++) {
      section.rows.forEach((row, i) => {
        const lastOfLast = section.repeats > 1 && rep === section.repeats && i === section.rows.length - 1;
        if (lastOfLast && (row.kind === "walk" || row.kind === "rest") && !section.recoveryAfterLast) return;
        const base = row.label.trim() || ROW_KINDS.find((k) => k.value === row.kind)!.label;
        steps.push(rowToStep(row, section.repeats > 1 ? `${base} ${rep}/${section.repeats}` : base));
      });
    }
  }
  if (steps.length > 300) throw new ManualError("Πολλά βήματα: έως 300 συνολικά.");
  return steps;
}

const fmtSec = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return s ? `${m}′${String(s).padStart(2, "0")}″` : `${m}′`;
};

export function totals(steps: Step[]): { durationSec: number; km: number } {
  let km = 0;
  for (const s of steps) {
    if (s.kind === "rest") continue;
    if (s.distanceM) km += s.distanceM / 1000;
    else km += s.durationSec / (s.pace ? (s.pace[0] + s.pace[1]) / 2 : DEFAULT_PACE[s.kind]);
  }
  return { durationSec: steps.reduce((t, s) => t + s.durationSec, 0), km: Math.round(km * 10) / 10 };
}

/** One readable line per section, e.g. "6 × (1 χλμ @ 5:00–5:10 + 2′ περπάτημα)". */
export function describeManual(structure: ManualStructure): string[] {
  return structure.sections.map((sec) => {
    const parts = sec.rows.map((r) => {
      const amount = r.mode === "distance" ? `${r.amount} χλμ` : (() => { try { return fmtSec(parseTime(r.amount)); } catch { return r.amount; } })();
      const name = (r.label.trim() || ROW_KINDS.find((k) => k.value === r.kind)!.label).toLowerCase();
      const tgt = r.pace ? ` @ ${r.pace}${r.paceSlow ? `–${r.paceSlow}` : ""}` : r.hrMin ? ` @ ${r.hrMin}–${r.hrMax || r.hrMin} bpm` : r.zone ? ` Z${r.zone}` : "";
      return `${amount} ${name}${tgt}`;
    });
    const body = parts.join(" + ");
    return sec.repeats > 1 ? `${sec.repeats} × (${body})` : `${sec.label}: ${body}`;
  });
}

/** Only call from event handlers: random values during render break prerendering. */
export const newId = () => crypto.randomUUID().slice(0, 8);

export function newRow(kind: RowKind, id = newId()): ManualRow {
  return { id, kind, label: "", mode: "time", amount: kind === "warmup" || kind === "cooldown" ? "10" : "", zone: "", pace: "", paceSlow: "", hrMin: "", hrMax: "" };
}

export function newSection(role: ManualSection["role"], id = newId()): ManualSection {
  const label = role === "main" ? "Κυρίως" : role === "warmup" ? "Ζέσταμα" : "Χαλάρωμα";
  return { id, label, role, repeats: 1, recoveryAfterLast: false, rows: [newRow(role === "main" ? "run" : role, `${id}-0`)] };
}

/** Starting point of a new workout, with fixed ids so it renders the same on server and client. */
export const emptyStructure = (): ManualStructure => ({
  version: 1, sections: [newSection("warmup", "s-warm"), newSection("main", "s-main"), newSection("cooldown", "s-cool")],
});
