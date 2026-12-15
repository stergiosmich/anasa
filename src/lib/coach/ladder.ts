import type { Goal, SessionRole, Step } from "./types";

/**
 * The progression ladder: run/walk patterns from 30 seconds of running up to an hour.
 * Each level is a whole session's main set. Warm-up and cool-down walks are added around it.
 */
interface Rung {
  runSec: number;
  walkSec: number;
  reps: number;
}

const m = (min: number) => min * 60;

export const LADDER: readonly Rung[] = [
  { runSec: 30, walkSec: 90, reps: 8 },
  { runSec: 45, walkSec: 90, reps: 8 },
  { runSec: 60, walkSec: 90, reps: 8 },
  { runSec: 60, walkSec: 60, reps: 10 },
  { runSec: 90, walkSec: 60, reps: 8 },
  { runSec: m(2), walkSec: 60, reps: 7 },
  { runSec: m(3), walkSec: 60, reps: 5 },
  { runSec: m(4), walkSec: 60, reps: 4 },
  { runSec: m(5), walkSec: 60, reps: 4 },
  { runSec: m(6), walkSec: 60, reps: 3 },
  { runSec: m(8), walkSec: 60, reps: 3 },
  { runSec: m(10), walkSec: 60, reps: 2 },
  { runSec: m(12), walkSec: 60, reps: 2 },
  { runSec: m(15), walkSec: 60, reps: 2 },
  { runSec: m(20), walkSec: 0, reps: 1 },
  { runSec: m(25), walkSec: 0, reps: 1 },
  { runSec: m(30), walkSec: 0, reps: 1 },
  { runSec: m(35), walkSec: 0, reps: 1 },
  { runSec: m(40), walkSec: 0, reps: 1 },
  { runSec: m(45), walkSec: 0, reps: 1 },
  { runSec: m(50), walkSec: 0, reps: 1 },
  { runSec: m(55), walkSec: 0, reps: 1 },
  { runSec: m(60), walkSec: 0, reps: 1 },
  // Half-marathon block: the rung is the weekly long run; the other runs of the week are easy.
  ...[65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120].map((min) => ({ runSec: m(min), walkSec: 0, reps: 1 })),
];

/** Levels from here up are half-marathon weeks (long run + easy runs). */
export const LONG_RUN_FROM = 23;
/** Easy run of a half-marathon week: grows a little with the long run. */
export const easyRunSec = (level: number) => (level < LONG_RUN_FROM + 6 ? m(40) : m(45));

export const MAX_LEVEL = LADDER.length - 1;

/** The level a goal is reached at. */
export const GOAL_LEVEL: Record<Goal, number> = {
  run30: 16, // 30 minutes non-stop
  first5k: 18, // ~40 minutes non-stop covers 5 km for most beginners
  back10k: 22, // an hour non-stop
  half: MAX_LEVEL, // a two-hour long run, which covers 21.1 km for most finishers
};

export const clampLevel = (level: number) => Math.max(0, Math.min(MAX_LEVEL, Math.round(level)));

const WARMUP_SEC = m(5);
const COOLDOWN_SEC = m(5);

export function stepsForLevel(level: number, role: SessionRole = "long"): Step[] {
  const l = clampLevel(level);
  if (l >= LONG_RUN_FROM && role === "easy") {
    return [
      { kind: "warmup", durationSec: WARMUP_SEC, targetRpe: [2, 3] },
      { kind: "run", durationSec: easyRunSec(l), targetRpe: [3, 4] },
      { kind: "cooldown", durationSec: COOLDOWN_SEC, targetRpe: [1, 2] },
    ];
  }
  const rung = LADDER[l]!;
  const steps: Step[] = [{ kind: "warmup", durationSec: WARMUP_SEC, targetRpe: [2, 3] }];
  for (let i = 0; i < rung.reps; i++) {
    steps.push({ kind: "run", durationSec: rung.runSec, targetRpe: [3, 5] });
    if (rung.walkSec && i < rung.reps - 1) steps.push({ kind: "walk", durationSec: rung.walkSec, targetRpe: [1, 2] });
  }
  steps.push({ kind: "cooldown", durationSec: COOLDOWN_SEC, targetRpe: [1, 2] });
  return steps;
}

const fmtShort = (sec: number) =>
  sec < 60 ? `${sec}″` : sec % 60 ? `${Math.floor(sec / 60)}′${sec % 60}″` : `${sec / 60}′`;

const fmtHours = (sec: number) => `${Math.floor(sec / 3600)}:${String(Math.round((sec % 3600) / 60)).padStart(2, "0")}`;

export function titleForLevel(level: number, role: SessionRole = "long"): string {
  const l = clampLevel(level);
  const rung = LADDER[l]!;
  if (l >= LONG_RUN_FROM) {
    return role === "easy" ? `Χαλαρό ${fmtShort(easyRunSec(l))}` : `Μεγάλο τρέξιμο ${fmtHours(rung.runSec)}`;
  }
  const run = fmtShort(rung.runSec);
  if (!rung.walkSec) return `${run} συνεχόμενο τρέξιμο`;
  const walk = fmtShort(rung.walkSec);
  return `${rung.reps} × ${run} τρέξιμο / ${walk} περπάτημα`;
}

/**
 * Starting level for someone who can run `longestRunSec` without stopping.
 * Starts a little below what they can do, so week one feels achievable.
 */
export function startLevel(longestRunSec: number): number {
  const comfortable = longestRunSec * 0.75;
  let level = 0;
  LADDER.forEach((rung, i) => {
    if (rung.runSec <= comfortable) level = i;
  });
  return level;
}

export const plannedRunSec = (steps: Step[]) => steps.filter((s) => s.kind === "run").reduce((a, s) => a + s.durationSec, 0);
export const plannedDurationSec = (steps: Step[]) => steps.reduce((a, s) => a + s.durationSec, 0);
