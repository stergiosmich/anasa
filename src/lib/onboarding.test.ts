import { describe, expect, it } from "vitest";
import { healthScreenOk, onboardingSchema, PARQ } from "./onboarding";

const base = {
  goal: "run30" as const, runDays: [1, 3, 6], longestRunSec: 60, restHr: null,
  parq: PARQ.map(() => false), doctorCleared: false,
};

describe("onboarding", () => {
  it("accepts a typical beginner", () => {
    expect(onboardingSchema.safeParse(base).success).toBe(true);
  });
  it("needs 2 to 4 run days without back-to-back runs", () => {
    expect(onboardingSchema.safeParse({ ...base, runDays: [1] }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, runDays: [1, 2, 4] }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, runDays: [6, 0, 3] }).success).toBe(false); // Sat + Sun
    expect(onboardingSchema.safeParse({ ...base, runDays: [1, 2, 4, 6] }).success).toBe(true);
  });
  it("blocks the plan on any health 'yes' until a doctor cleared it", () => {
    const parq = PARQ.map((_, i) => i === 0);
    expect(healthScreenOk({ parq, doctorCleared: false })).toBe(false);
    expect(healthScreenOk({ parq, doctorCleared: true })).toBe(true);
    expect(healthScreenOk({ parq: base.parq, doctorCleared: false })).toBe(true);
  });
});
