import type { Decision } from "./adapt";
import { addDays } from "./dates";
import { clampLevel } from "./ladder";
import { buildPlan } from "./plan";
import type { IsoDate, PlannedSession, Profile } from "./types";

export interface Replan {
  /** Ids of future sessions to delete. */
  remove: string[];
  /** New future sessions. */
  add: PlannedSession[];
  fromLevel: number;
  toLevel: number;
}

/**
 * Applies a decision: everything after today is rebuilt from the adjusted level.
 * Past sessions and today's session stay as they are.
 */
export function replan(
  sessions: PlannedSession[], decision: Decision, profile: Profile, today: IsoDate, newId: () => string,
): Replan | null {
  if (decision.kind === "none") return null;
  const plan = sessions.filter((s) => s.purpose === "plan").sort((a, b) => a.date.localeCompare(b.date));
  const future = plan.filter((s) => s.date > today);
  const current = future[0]?.level ?? plan.filter((s) => s.date <= today).at(-1)?.level ?? 0;
  const toLevel = clampLevel(current + decision.levelDelta);
  return {
    remove: future.map((s) => s.id),
    add: buildPlan(addDays(today, 1), toLevel, profile, newId),
    fromLevel: current,
    toLevel,
  };
}
