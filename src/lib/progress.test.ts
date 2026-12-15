import { describe, expect, it } from "vitest";
import { paceText, periods } from "./progress";

describe("progress", () => {
  it("groups runs by week, Monday first, including empty weeks", () => {
    const runs = [
      { date: "2026-12-14", durationSec: 1800, distanceKm: 4, avgHr: 140 },
      { date: "2026-12-16", durationSec: 1200, distanceKm: 3, avgHr: 150 },
      { date: "2026-12-02", durationSec: 600, distanceKm: 1.5, avgHr: null },
    ];
    const plan = [{ date: "2026-12-14", done: true }, { date: "2026-12-16", done: true }, { date: "2026-12-18", done: false }];
    const p = periods(runs, plan, "week", "2026-12-17", 3);
    expect(p.map((x) => x.key)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(p[2]).toMatchObject({ runs: 2, minutes: 50, km: 7, avgHr: 145, planned: 2, done: 2 });
    expect(p[1]!.runs).toBe(0);
    expect(p[0]!.runs).toBe(1);
  });

  it("groups by month", () => {
    const p = periods([{ date: "2026-11-03", durationSec: 600, distanceKm: 2, avgHr: null }], [], "month", "2026-12-17", 2);
    expect(p.map((x) => x.key)).toEqual(["2026-11", "2026-12"]);
    expect(p[0]!.longLabel).toBe("Νοε 2026");
  });

  it("formats pace", () => {
    expect(paceText(2100, 5)).toBe("7:00/χλμ");
    expect(paceText(100, 0)).toBe("—");
  });
});
