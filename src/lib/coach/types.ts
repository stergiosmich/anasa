// Domain types for the Anasa coaching engine.
// Everything here is plain data so the engine can run on the server, in tests, or in the mobile app.

/** ISO date, yyyy-mm-dd. */
export type IsoDate = string;

/** "rest" is a standing/passive break, only used in workouts the runner writes themselves. */
export type StepKind = "warmup" | "run" | "walk" | "rest" | "cooldown";

/** One block of a session. Beginners train by time and feel, not by pace. */
export interface Step {
  kind: StepKind;
  /** For distance steps, an estimate from the pace target. */
  durationSec: number;
  /** Rate of perceived effort the step should feel like, 1 (very easy) to 10 (max). */
  targetRpe: [number, number];
  // The fields below only appear in workouts the runner writes themselves (advanced mode).
  label?: string;
  /** Step ends after this distance instead of after durationSec. */
  distanceM?: number;
  /** Pace target, seconds per km: [fast, slow]. */
  pace?: [number, number];
  /** Heart-rate target, bpm: [min, max]. */
  hr?: [number, number];
  zone?: 1 | 2 | 3 | 4 | 5;
}

/** "manual" sessions are written by the runner and ignored by the coach. */
export type SessionPurpose = "discovery" | "test" | "plan" | "manual";

export interface PlannedSession {
  id: string;
  date: IsoDate;
  purpose: SessionPurpose;
  /** Index into the progression ladder (plan sessions only). */
  level: number | null;
  title: string;
  steps: Step[];
}

/** What the user actually did, from a watch, the phone, or a manual entry. */
export interface Activity {
  sessionId: string | null;
  date: IsoDate;
  /** Total moving time, seconds. */
  durationSec: number;
  distanceKm: number;
  avgHr: number | null;
  /** Seconds spent running (not walking). Null when the source can't tell. */
  runSec: number | null;
  /** Post-run "how did it feel" tap, 1 (easy) to 5 (very hard). */
  feel: 1 | 2 | 3 | 4 | 5 | null;
}

export interface Profile {
  restHr: number | null;
  maxHr: number | null;
  /** Weekdays to train, 0 = Sunday. Two to four of them. */
  runDays: number[];
  goal: Goal;
}

export type Goal = "run30" | "first5k" | "back10k" | "half";

/** In half-marathon weeks one session is the long run and the others are easy runs. */
export type SessionRole = "long" | "easy";

/**
 * How this runner's body responds, learned from the discovery period and the test.
 * Speed and heart rate of an easy, steady effort.
 */
export interface Baseline {
  speedKmh: number;
  hr: number | null;
  restHr: number;
  /** Longest continuous run the user managed, seconds. */
  longestRunSec: number;
  /** Date the baseline was last updated. */
  updated: IsoDate;
}
