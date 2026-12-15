import { plannedDurationSec, plannedRunSec } from "./ladder";
import type { Activity, Baseline, IsoDate, PlannedSession } from "./types";

/**
 * Adaptation rules, in plain words:
 *
 * 1. Completion. Did they do the session? Under 80% three times in a row, or under 70% twice
 *    in a row, means the plan is too much right now: step back.
 * 2. Response. How did the body take it? We compare speed per heartbeat with the baseline.
 *    A run that is clearly worse (or that felt very hard) is a flag. One flag can be a bad day,
 *    so we only note it. A second flag within the last four sessions holds the level for a week;
 *    a third within five steps back.
 * 3. Going well. Three full sessions in a row that felt easy and showed no flags let the
 *    runner skip a repeat week.
 *
 * Only sessions after the last adaptation count, so one streak changes the plan once.
 */

export const COMPLETION_SOFT = 0.8;
export const COMPLETION_HARD = 0.7;
/** Below this share of the baseline's speed-per-heartbeat, a run is flagged. */
export const RESPONSE_FLAG = 0.9;

export interface Outcome {
  session: PlannedSession;
  activity: Activity | null;
  completion: number;
  /** Speed-per-heartbeat relative to baseline; null without heart rate data. */
  response: number | null;
  flagged: boolean;
  reason: string | null;
}

export type Decision =
  | { kind: "none" }
  | { kind: "hold"; levelDelta: -1; reasons: string[] }
  | { kind: "stepBack"; levelDelta: -2; reasons: string[] }
  | { kind: "advance"; levelDelta: 1; reasons: string[] };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** 0..1, how much of the planned running was done. A missed session is 0. */
export function completion(session: PlannedSession, activity: Activity | null): number {
  if (!activity) return 0;
  const plannedRun = plannedRunSec(session.steps);
  if (activity.runSec != null && plannedRun > 0) return round2(Math.min(1, activity.runSec / plannedRun));
  return round2(Math.min(1, activity.durationSec / Math.max(1, plannedDurationSec(session.steps))));
}

/**
 * Speed per heartbeat above resting, relative to the baseline. 1.0 = same as baseline.
 * Example: baseline 5 km in 35′ at 148 bpm. A 5 km in 45′ at 155 bpm gives ~0.71, which is flagged.
 * Walk breaks lower both speed and heart rate, so the ratio stays roughly comparable across levels.
 */
export function response(baseline: Baseline, activity: Activity): number | null {
  if (!baseline.hr || !activity.avgHr || activity.distanceKm <= 0 || activity.durationSec <= 0) return null;
  const reserve = (hr: number) => Math.max(1, hr - baseline.restHr);
  const speed = activity.distanceKm / (activity.durationSec / 3600);
  return round2(speed / reserve(activity.avgHr) / (baseline.speedKmh / reserve(baseline.hr)));
}

export function outcome(session: PlannedSession, activity: Activity | null, baseline: Baseline): Outcome {
  const done = completion(session, activity);
  const resp = activity ? response(baseline, activity) : null;
  let reason: string | null = null;
  if (resp != null && resp < RESPONSE_FLAG) reason = `Πιο κουραστικό από το συνηθισμένο για το σώμα σου (${Math.round(resp * 100)}% του baseline)`;
  else if (activity?.feel != null && activity.feel >= 4) reason = "Είπες ότι ήταν πολύ δύσκολο";
  return { session, activity, completion: done, response: resp, flagged: reason != null, reason };
}

/**
 * Decide from past sessions, newest last. Pass only sessions after the last adaptation
 * and on or before today.
 */
export function decide(outcomes: Outcome[]): Decision {
  const recent = (n: number) => outcomes.slice(-n);
  const last3 = recent(3);
  const last2 = recent(2);

  if (last3.length === 3 && last3.every((o) => o.completion < COMPLETION_SOFT))
    return { kind: "stepBack", levelDelta: -2, reasons: ["Οι 3 τελευταίες προπονήσεις ολοκληρώθηκαν κάτω από 80%"] };
  if (last2.length === 2 && last2.every((o) => o.completion < COMPLETION_HARD))
    return { kind: "stepBack", levelDelta: -2, reasons: ["Οι 2 τελευταίες προπονήσεις ολοκληρώθηκαν κάτω από 70%"] };

  const flags5 = recent(5).filter((o) => o.flagged);
  if (flags5.length >= 3) return { kind: "stepBack", levelDelta: -2, reasons: flags5.map((o) => o.reason!) };
  const flags4 = recent(4).filter((o) => o.flagged);
  if (flags4.length >= 2) return { kind: "hold", levelDelta: -1, reasons: flags4.map((o) => o.reason!) };

  if (last3.length === 3 && last3.every((o) => o.completion >= 0.95 && !o.flagged && o.activity?.feel != null && o.activity.feel <= 2))
    return { kind: "advance", levelDelta: 1, reasons: ["Οι 3 τελευταίες ήταν πλήρεις και ένιωσες άνετα"] };

  return { kind: "none" };
}

/** Outcomes for plan sessions between `since` (exclusive) and `today` (inclusive). */
export function collectOutcomes(
  sessions: PlannedSession[], activities: Activity[], baseline: Baseline, since: IsoDate | null, today: IsoDate,
): Outcome[] {
  const bySession = new Map(activities.filter((a) => a.sessionId).map((a) => [a.sessionId!, a]));
  return sessions
    .filter((s) => s.purpose === "plan" && s.date <= today && (!since || s.date > since))
    // a session dated today with no activity yet isn't missed
    .filter((s) => s.date < today || bySession.has(s.id))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => outcome(s, bySession.get(s.id) ?? null, baseline));
}
