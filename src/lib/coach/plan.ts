import { nextRunDates } from "./dates";
import { GOAL_LEVEL, LONG_RUN_FROM, clampLevel, stepsForLevel, titleForLevel } from "./ladder";
import type { IsoDate, PlannedSession, Profile } from "./types";

/**
 * One level per week. Every fourth week repeats the previous week, so the body catches up.
 * The plan runs until the goal level has been done for a full week.
 */
export function weeklyLevels(fromLevel: number, goalLevel: number): number[] {
  const out: number[] = [];
  let level = clampLevel(fromLevel);
  const goal = clampLevel(goalLevel);
  while (true) {
    const week = out.length + 1;
    if (week % 4 === 0 && out.length) out.push(out[out.length - 1]!);
    else {
      out.push(level);
      if (level >= goal) break;
      level += 1;
    }
  }
  return out;
}

export function buildPlan(
  from: IsoDate, startLevel: number, profile: Profile, newId: () => string,
): PlannedSession[] {
  const perWeek = profile.runDays.length;
  if (perWeek < 2 || perWeek > 4) throw new Error("Choose 2 to 4 run days a week");
  const levels = weeklyLevels(startLevel, GOAL_LEVEL[profile.goal]);
  const dates = nextRunDates(from, profile.runDays, levels.length * perWeek);
  return dates.map((date, i) => {
    const level = levels[Math.floor(i / perWeek)]!;
    // In half-marathon weeks the last run of the week is the long one.
    const role = level >= LONG_RUN_FROM && i % perWeek !== perWeek - 1 ? "easy" : "long";
    return { id: newId(), date, purpose: "plan", level, title: titleForLevel(level, role), steps: stepsForLevel(level, role) };
  });
}
