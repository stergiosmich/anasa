import type { Step } from "@/lib/coach";

export const STEP_LABEL: Record<Step["kind"], string> = {
  warmup: "Ζέσταμα με περπάτημα",
  run: "Τρέξιμο",
  walk: "Περπάτημα",
  rest: "Στάση",
  cooldown: "Χαλάρωμα με περπάτημα",
};

export function fmtMin(sec: number): string {
  if (sec < 60) return `${sec}″`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}′${String(s).padStart(2, "0")}″` : `${m}′`;
}

/** Collapses run/walk repeats into "8 × (30″ τρέξιμο + 1′30″ περπάτημα)". */
export function summarize(steps: Step[]): string[] {
  const out: string[] = [];
  const main = steps.filter((s) => s.kind === "run" || s.kind === "walk");
  const runs = main.filter((s) => s.kind === "run");
  const walk = main.find((s) => s.kind === "walk");
  const warm = steps.find((s) => s.kind === "warmup");
  const cool = steps.find((s) => s.kind === "cooldown");
  if (warm) out.push(`${fmtMin(warm.durationSec)} ${STEP_LABEL.warmup.toLowerCase()}`);
  if (runs.length > 1 && walk) out.push(`${runs.length} × ${fmtMin(runs[0]!.durationSec)} τρέξιμο, με ${fmtMin(walk.durationSec)} περπάτημα ανάμεσα`);
  else if (runs[0]) out.push(`${fmtMin(runs[0].durationSec)} τρέξιμο`);
  if (cool) out.push(`${fmtMin(cool.durationSec)} ${STEP_LABEL.cooldown.toLowerCase()}`);
  return out;
}

export function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("el-GR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));
}
