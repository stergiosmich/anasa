import { describe, expect, it } from "vitest";
import { buildManualSteps, describeManual, ManualError, parseTime, totals, type ManualStructure } from "./manual";
import { toIntervalsText } from "./intervals/workout";

const row = (o: Partial<ManualStructure["sections"][0]["rows"][0]>) => ({
  id: "x", kind: "run" as const, label: "", mode: "time" as const, amount: "5", zone: "" as const, pace: "", paceSlow: "", hrMin: "", hrMax: "", ...o,
});

const intervals: ManualStructure = {
  version: 1,
  sections: [
    { id: "a", label: "Ζέσταμα", role: "warmup", repeats: 1, recoveryAfterLast: false, rows: [row({ kind: "warmup", amount: "10", zone: "1" })] },
    { id: "b", label: "Κυρίως", role: "main", repeats: 6, recoveryAfterLast: false, rows: [
      row({ mode: "distance", amount: "0.4", pace: "5:00", paceSlow: "5:10" }), row({ kind: "walk", amount: "1:30" }),
    ] },
    { id: "c", label: "Χαλάρωμα", role: "cooldown", repeats: 1, recoveryAfterLast: false, rows: [row({ kind: "cooldown", amount: "5" })] },
  ],
};

describe("manual workouts", () => {
  it("parses times", () => {
    expect(parseTime("25")).toBe(1500);
    expect(parseTime("4:30")).toBe(270);
    expect(parseTime("1:05:00")).toBe(3900);
    expect(() => parseTime("4:75")).toThrow(ManualError);
  });

  it("expands repeats and drops the last recovery", () => {
    const steps = buildManualSteps(intervals);
    expect(steps).toHaveLength(1 + 6 + 5 + 1);
    expect(steps[1]).toMatchObject({ kind: "run", distanceM: 400, pace: [300, 310], label: "Τρέξιμο 1/6" });
    expect(steps.at(-2)!.kind).toBe("run");
    expect(totals(steps).km).toBeGreaterThan(3);
  });

  it("exports pace targets to Intervals", () => {
    const text = toIntervalsText(buildManualSteps(intervals));
    expect(text).toContain("0.4km 5:00-5:10/km Pace");
    expect(text).toContain("Z1 HR");
  });

  it("needs a running step", () => {
    expect(() => buildManualSteps({ version: 1, sections: [intervals.sections[0]!] })).toThrow("τρεξίματος");
  });

  it("describes sections", () => {
    expect(describeManual(intervals)[1]).toBe("6 × (0.4 χλμ τρέξιμο @ 5:00–5:10 + 1′30″ περπάτημα)");
  });
});
