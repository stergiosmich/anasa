import { addDays, nextRunDates } from "./dates";
import type { Activity, Baseline, IsoDate, PlannedSession, Profile, Step } from "./types";

/**
 * First ~10 days: easy runs by feel so we learn how this person responds,
 * then one steady test. No plan exists yet.
 */
export const DISCOVERY_DAYS = 10;

const easyByFeel: Step[] = [
  { kind: "warmup", durationSec: 300, targetRpe: [2, 3] },
  // One block: run while it feels easy, walk whenever it doesn't. The app records which is which.
  { kind: "run", durationSec: 1200, targetRpe: [3, 4] },
  { kind: "cooldown", durationSec: 300, targetRpe: [1, 2] },
];

const steadyTest: Step[] = [
  { kind: "warmup", durationSec: 300, targetRpe: [2, 3] },
  { kind: "run", durationSec: 1200, targetRpe: [4, 5] },
  { kind: "cooldown", durationSec: 300, targetRpe: [1, 2] },
];

export function discoverySessions(start: IsoDate, profile: Profile, newId: () => string): PlannedSession[] {
  const lastEasyDay = addDays(start, DISCOVERY_DAYS - 2);
  const easyDates = nextRunDates(start, profile.runDays, 7).filter((d) => d <= lastEasyDay);
  const [testDate] = nextRunDates(addDays(lastEasyDay, 1), profile.runDays, 1);
  return [
    ...easyDates.map((date, i) => ({
      id: newId(), date, purpose: "discovery" as const, level: null,
      title: `Χαλαρό με αίσθηση ${i + 1}/${easyDates.length}`, steps: easyByFeel,
    })),
    { id: newId(), date: testDate!, purpose: "test" as const, level: null, title: "Σταθερό 20λεπτο (τεστ)", steps: steadyTest },
  ];
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

/**
 * Builds the baseline from the discovery runs and the test.
 * The test sets speed and heart rate when it has them; otherwise the median easy run does.
 * `longestRunSec` comes from the user's own answer ("how long could you run without stopping?")
 * or from the watch's longest uninterrupted running segment.
 */
export function buildBaseline(
  discovery: Activity[], test: Activity | null, profile: Profile, longestRunSec: number, today: IsoDate,
): Baseline {
  const usable = (a: Activity) => a.distanceKm > 0 && a.durationSec >= 600;
  const speed = (a: Activity) => a.distanceKm / (a.durationSec / 3600);
  const easy = discovery.filter(usable);
  const source = test && usable(test) ? [test] : easy;
  if (!source.length) throw new Error("Need at least one run of 10 minutes or more to build a baseline");
  const hrs = source.map((a) => a.avgHr).filter((h): h is number => h != null);
  return {
    speedKmh: Math.round(median(source.map(speed)) * 100) / 100,
    hr: hrs.length ? Math.round(median(hrs)) : null,
    restHr: profile.restHr ?? 65,
    longestRunSec,
    updated: today,
  };
}
