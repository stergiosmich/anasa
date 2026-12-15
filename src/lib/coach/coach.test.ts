import { describe, expect, it } from "vitest";
import {
  buildBaseline, buildPlan, collectOutcomes, completion, decide, discoverySessions, GOAL_LEVEL, LADDER,
  nextRunDates, outcome, plannedRunSec, replan, response, startLevel, stepsForLevel, weekday, weeklyLevels,
  type Activity, type Baseline, type Outcome, type PlannedSession, type Profile,
} from "./index";

let n = 0;
const id = () => `s${++n}`;
const profile: Profile = { restHr: 65, maxHr: 185, runDays: [1, 3, 6], goal: "run30" };
const baseline: Baseline = { speedKmh: 5 / (35 / 60), hr: 148, restHr: 65, longestRunSec: 120, updated: "2027-01-01" };

const act = (p: Partial<Activity>): Activity => ({
  sessionId: null, date: "2027-01-01", durationSec: 1800, distanceKm: 4, avgHr: null, runSec: null, feel: null, ...p,
});

describe("dates", () => {
  it("picks only the chosen weekdays", () => {
    const d = nextRunDates("2027-01-04", [1, 3, 6], 6); // 2027-01-04 is a Monday
    expect(d.map(weekday)).toEqual([1, 3, 6, 1, 3, 6]);
  });
});

describe("ladder", () => {
  it("starts gently below what the runner can do", () => {
    expect(startLevel(0)).toBe(0);
    expect(LADDER[startLevel(120)]!.runSec).toBeLessThanOrEqual(90);
    expect(LADDER[startLevel(30 * 60)]!.runSec).toBe(20 * 60);
  });
  it("builds warm-up, alternating run/walk without a trailing walk, cool-down", () => {
    const steps = stepsForLevel(0);
    expect(steps[0]!.kind).toBe("warmup");
    expect(steps.at(-1)!.kind).toBe("cooldown");
    expect(steps.at(-2)!.kind).toBe("run");
    expect(plannedRunSec(steps)).toBe(8 * 30);
  });
});

describe("discovery", () => {
  it("schedules easy runs then a test within about ten days", () => {
    const s = discoverySessions("2027-01-04", profile, id);
    expect(s.at(-1)!.purpose).toBe("test");
    expect(s.filter((x) => x.purpose === "discovery").length).toBeGreaterThanOrEqual(3);
    expect(s.at(-1)!.date <= "2027-01-16").toBe(true);
  });
  it("prefers the test for the baseline", () => {
    const b = buildBaseline([act({ distanceKm: 3, avgHr: 150 })], act({ distanceKm: 5, durationSec: 2100, avgHr: 148 }), profile, 120, "2027-01-15");
    expect(b.speedKmh).toBeCloseTo(8.57, 1);
    expect(b.hr).toBe(148);
  });
});

describe("plan", () => {
  it("repeats every fourth week and ends at the goal", () => {
    const levels = weeklyLevels(10, 16);
    expect(levels[3]).toBe(levels[2]);
    expect(levels.at(-1)).toBe(16);
  });
  it("puts the same level on every session of a week", () => {
    const plan = buildPlan("2027-01-18", 10, profile, id);
    expect(plan.slice(0, 3).every((s) => s.level === 10)).toBe(true);
    expect(plan[3]!.level).toBe(11);
    expect(plan.at(-1)!.level).toBe(GOAL_LEVEL.run30);
  });
});

describe("response", () => {
  it("flags the user's example: 5k in 45′ at 155 after a 35′ at 148 baseline", () => {
    const r = response(baseline, act({ distanceKm: 5, durationSec: 45 * 60, avgHr: 155 }))!;
    expect(r).toBeCloseTo(0.72, 1);
  });
  it("is ~1 for a baseline-like run, and null without heart rate", () => {
    expect(response(baseline, act({ distanceKm: 5, durationSec: 35 * 60, avgHr: 148 }))).toBeCloseTo(1, 2);
    expect(response(baseline, act({ avgHr: null }))).toBeNull();
  });
});

const session = (date: string, level = 5): PlannedSession => ({ id: id(), date, purpose: "plan", level, title: "", steps: stepsForLevel(level) });
const o = (done: number, flagged = false, feel: Activity["feel"] = 3): Outcome => ({
  session: session("2027-02-01"), activity: act({ feel }), completion: done, response: null, flagged, reason: flagged ? "x" : null,
});

describe("decide", () => {
  it("steps back after 3 sessions under 80%", () => {
    expect(decide([o(0.75), o(0.79), o(0.6)]).kind).toBe("stepBack");
  });
  it("steps back after 2 sessions under 70%", () => {
    expect(decide([o(1), o(0.65), o(0.5)]).kind).toBe("stepBack");
  });
  it("only notes a single bad day", () => {
    expect(decide([o(1), o(1, true), o(1)]).kind).toBe("none");
  });
  it("holds after a second flag, steps back after a third", () => {
    expect(decide([o(1, true), o(1), o(1, true)]).kind).toBe("hold");
    expect(decide([o(1, true), o(1), o(1, true), o(1), o(1, true)]).kind).toBe("stepBack");
  });
  it("advances after three complete, easy sessions", () => {
    expect(decide([o(1, false, 2), o(1, false, 1), o(0.97, false, 2)]).kind).toBe("advance");
  });
});

describe("completion and outcomes", () => {
  it("uses running time when known and counts misses as 0", () => {
    const s = session("2027-02-01", 0);
    expect(completion(s, act({ runSec: 120 }))).toBe(0.5);
    expect(completion(s, null)).toBe(0);
  });
  it("flags runs that felt very hard", () => {
    expect(outcome(session("2027-02-01"), act({ feel: 5 }), baseline).flagged).toBe(true);
  });
  it("does not count today's session as missed before it is done", () => {
    const s = [session("2027-02-01"), session("2027-02-03")];
    const out = collectOutcomes(s, [], baseline, null, "2027-02-03");
    expect(out).toHaveLength(1);
    expect(out[0]!.completion).toBe(0);
  });
});

describe("replan", () => {
  it("rebuilds only future sessions from the adjusted level", () => {
    const plan = buildPlan("2027-01-18", 8, profile, id);
    const today = plan[4]!.date;
    const r = replan(plan, { kind: "stepBack", levelDelta: -2, reasons: [] }, profile, today, id)!;
    expect(r.remove).toHaveLength(plan.filter((s) => s.date > today).length);
    expect(r.add[0]!.date > today).toBe(true);
    expect(r.toLevel).toBe(r.fromLevel - 2);
  });
});

describe("half marathon", () => {
  it("alternates easy runs with a weekly long run that grows to two hours", async () => {
    const { buildPlan, plannedRunSec, LONG_RUN_FROM, GOAL_LEVEL, startLevel } = await import("./index");
    const profile = { goal: "half" as const, runDays: [2, 4, 6], restHr: 60, maxHr: 185 };
    const start = startLevel(3600);
    expect(start).toBeLessThan(LONG_RUN_FROM);
    let n = 0;
    const plan = buildPlan("2027-01-04", start, profile, () => String(n++));
    const longWeeks = plan.filter((s) => (s.level ?? 0) >= LONG_RUN_FROM);
    expect(longWeeks.length).toBeGreaterThan(0);
    const last = plan.slice(-3);
    expect(last.map((s) => s.level)).toEqual([GOAL_LEVEL.half, GOAL_LEVEL.half, GOAL_LEVEL.half]);
    expect(plannedRunSec(last[2]!.steps)).toBe(120 * 60);
    expect(plannedRunSec(last[0]!.steps)).toBe(45 * 60);
    expect(last[2]!.title).toBe("Μεγάλο τρέξιμο 2:00");
    expect(last[0]!.title).toBe("Χαλαρό 45′");
  });

  it("keeps the 10K goal at an hour", async () => {
    const { GOAL_LEVEL, LADDER } = await import("./index");
    expect(LADDER[GOAL_LEVEL.back10k]!.runSec).toBe(3600);
  });
});
