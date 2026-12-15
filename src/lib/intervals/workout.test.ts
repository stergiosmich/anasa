import { describe, expect, it } from "vitest";
import { stepsForLevel } from "@/lib/coach";
import { fmtDuration, toEvent, toIntervalsText } from "./workout";
import { encodeWorkoutFit } from "@/lib/fit";

describe("intervals workout text", () => {
  it("formats durations", () => {
    expect(fmtDuration(30)).toBe("30s");
    expect(fmtDuration(90)).toBe("1m30s");
    expect(fmtDuration(300)).toBe("5m");
  });

  it("collapses run/walk pairs into a repeat", () => {
    const steps = stepsForLevel(1);
    const text = toIntervalsText(steps);
    const runs = steps.filter((s) => s.kind === "run").length;
    expect(text).toContain(`${runs - 1}x`);
    expect(text.startsWith("- Περπάτημα ζέσταμα 5m Z1 HR")).toBe(true);
    expect(text.trim().endsWith("- Περπάτημα χαλάρωμα 5m Z1 HR")).toBe(true);
  });

  it("builds an upsertable event with our prefix", () => {
    const e = toEvent({ id: "abc", date: "2026-12-20", purpose: "plan", level: 3, title: "t", steps: stepsForLevel(3) });
    expect(e.external_id).toBe("anasa:abc");
    expect(e.start_date_local).toBe("2026-12-20T00:00:00");
    expect(e.moving_time).toBeGreaterThan(600);
  });
});

describe("fit encoder", () => {
  it("writes a valid header", () => {
    const f = encodeWorkoutFit("Τρέξιμο / περπάτημα", stepsForLevel(5), 0);
    expect(String.fromCharCode(...f.slice(8, 12))).toBe(".FIT");
    expect(new DataView(f.buffer).getUint32(4, true)).toBe(f.length - 16);
  });
});
