import type { PlannedSession, Step } from "@/lib/coach";

/** Prefix of the external_id we give our workouts in Intervals.icu, so we only ever touch our own. */
export const EXTERNAL_PREFIX = "anasa:";

const CUE: Record<Step["kind"], string> = {
  warmup: "Περπάτημα ζέσταμα",
  run: "Τρέξιμο",
  walk: "Περπάτημα",
  cooldown: "Περπάτημα χαλάρωμα",
};
// Easy effort only: walking in Z1, running in Z2 (the "can talk" pace).
const ZONE: Record<Step["kind"], string> = { warmup: "Z1 HR", run: "Z2 HR", walk: "Z1 HR", cooldown: "Z1 HR" };

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (!m) return `${s}s`;
  return s ? `${m}m${s}s` : `${m}m`;
}

const line = (s: Step) => `- ${CUE[s.kind]} ${fmtDuration(s.durationSec)} ${ZONE[s.kind]}`;
const same = (a?: Step, b?: Step) => !!a && !!b && a.kind === b.kind && a.durationSec === b.durationSec;

/**
 * Intervals.icu workout text. Repeated run/walk pairs become one "Nx" block, which Intervals
 * turns into a repeat on the watch.
 */
export function toIntervalsText(steps: Step[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < steps.length) {
    const a = steps[i]!;
    const b = steps[i + 1];
    if ((a.kind === "run" || a.kind === "walk") && b && b.kind !== a.kind && (b.kind === "run" || b.kind === "walk")) {
      let n = 1;
      while (same(steps[i + n * 2], a) && same(steps[i + n * 2 + 1], b)) n++;
      if (n > 1) {
        out.push("", `${n}x`, line(a), line(b), "");
        i += n * 2;
        continue;
      }
    }
    out.push(line(a));
    i++;
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export interface IntervalsEvent {
  category: "WORKOUT";
  type: "Run";
  start_date_local: string;
  name: string;
  description: string;
  moving_time: number;
  external_id: string;
}

export function toEvent(s: PlannedSession): IntervalsEvent {
  return {
    category: "WORKOUT",
    type: "Run",
    start_date_local: `${s.date}T00:00:00`,
    name: s.title,
    description: `Anasa · τρέξε σε ρυθμό που μπορείς να μιλάς.\n\n${toIntervalsText(s.steps)}`,
    moving_time: s.steps.reduce((t, x) => t + x.durationSec, 0),
    external_id: EXTERNAL_PREFIX + s.id,
  };
}
