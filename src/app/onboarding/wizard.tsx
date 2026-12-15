"use client";

import { useState, useTransition } from "react";
import {
  GOALS, HALF_MIN_DAYS, HALF_MIN_RUN_SEC, LONGEST_RUN_OPTIONS, onboardingSchema, PARQ, WEEKDAYS, type OnboardingInput,
} from "@/lib/onboarding";
import { completeOnboarding } from "./actions";

type Goal = OnboardingInput["goal"];
const STEPS = ["Στόχος", "Εμπειρία", "Μέρες", "Υγεία"] as const;
// Monday first, as Greek calendars show it.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function Wizard() {
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal>("run30");
  const [longestRunSec, setLongest] = useState<number>(0);
  const [runDays, setRunDays] = useState<number[]>([1, 3, 6]);
  const [restHr, setRestHr] = useState("");
  const [parq, setParq] = useState<boolean[]>(PARQ.map(() => false));
  const [doctorCleared, setDoctorCleared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsDoctor, setNeedsDoctor] = useState(false);
  const [pending, start] = useTransition();

  const input: OnboardingInput = {
    goal, longestRunSec, runDays, restHr: restHr ? Number(restHr) : null, parq, doctorCleared,
  };
  const anyYes = parq.some(Boolean);

  function next() {
    setError(null);
    if (step === 1 && goal === "half" && longestRunSec < HALF_MIN_RUN_SEC) {
      return setError("Για τον ημιμαραθώνιο χρειάζεται να τρέχεις ήδη 45′ χωρίς στάση. Διάλεξε «Επιστροφή στα 10 χλμ» και θα σου προτείνουμε τα 21 όταν φτάσεις εκεί.");
    }
    if (step === 2) {
      const r = onboardingSchema.shape.runDays.safeParse(runDays);
      if (!r.success) return setError(r.error.issues[0]!.message);
      if (goal === "half" && runDays.length < HALF_MIN_DAYS) return setError("Για τον ημιμαραθώνιο διάλεξε 3 ή 4 μέρες.");
    }
    if (step < STEPS.length - 1) return setStep(step + 1);
    start(async () => {
      const res = await completeOnboarding(input);
      if ("needsDoctor" in res) setNeedsDoctor(true);
      else if (!res.ok) setError(res.error);
    });
  }

  if (needsDoctor)
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">Πρώτα μια κουβέντα με τον γιατρό σου</h2>
        <p className="text-muted-foreground">
          Από τις απαντήσεις σου, καλό είναι να σε δει γιατρός πριν ξεκινήσεις. Όταν πάρεις το ΟΚ, γύρνα εδώ και
          τσέκαρε ότι σε έχει εγκρίνει. Θα σε περιμένουμε.
        </p>
        <button onClick={() => { setNeedsDoctor(false); setStep(3); }} className="self-start underline">Πίσω</button>
      </div>
    );

  return (
    <div className="flex flex-col gap-8">
      <ol className="flex gap-2" aria-label="Βήματα">
        {STEPS.map((s, i) => (
          <li key={s} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`} title={s} />
        ))}
      </ol>

      {step === 0 && (
        <Section title="Τι θέλεις να πετύχεις;">
          {(Object.keys(GOALS) as Goal[]).map((g) => (
            <Choice key={g} selected={goal === g} onClick={() => setGoal(g)} label={GOALS[g].label} hint={GOALS[g].hint} />
          ))}
        </Section>
      )}

      {step === 1 && (
        <Section title="Πόση ώρα μπορείς να τρέξεις σήμερα χωρίς να σταματήσεις;"
          hint="Ειλικρινά, χωρίς άγχος. Από εδώ ξεκινάμε, όχι από εκεί που θα θέλαμε.">
          {LONGEST_RUN_OPTIONS.map((o) => (
            <Choice key={o.sec} selected={longestRunSec === o.sec} onClick={() => setLongest(o.sec)} label={o.label} />
          ))}
          <label className="mt-2 flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Παλμοί ηρεμίας (αν τους ξέρεις, προαιρετικό)</span>
            <input inputMode="numeric" value={restHr} onChange={(e) => setRestHr(e.target.value.replace(/\D/g, ""))}
              placeholder="π.χ. 65" className="rounded-xl border border-border px-4 py-3 text-base" />
          </label>
        </Section>
      )}

      {step === 2 && (
        <Section title="Ποιες μέρες θα τρέχεις;" hint="2 έως 4 μέρες, με ξεκούραση ανάμεσα. Τα περισσότερα ξεκινούν με 3.">
          <div className="grid grid-cols-7 gap-2">
            {WEEK_ORDER.map((d) => {
              const on = runDays.includes(d);
              return (
                <button key={d} type="button" aria-pressed={on}
                  onClick={() => setRunDays(on ? runDays.filter((x) => x !== d) : [...runDays, d])}
                  className={`rounded-xl border py-3 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {WEEKDAYS[d]}
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {step === 3 && (
        <Section title="Λίγα για την υγεία σου" hint="Απάντησε Ναι σε ό,τι ισχύει.">
          {PARQ.map((q, i) => (
            <label key={q} className="flex items-start justify-between gap-4 border-b border-border py-3 text-sm">
              <span>{q}</span>
              <input type="checkbox" className="mt-1 size-5 accent-primary" checked={parq[i]}
                onChange={(e) => setParq(parq.map((v, j) => (j === i ? e.target.checked : v)))} />
            </label>
          ))}
          {anyYes && (
            <label className="mt-2 flex items-start gap-3 rounded-xl bg-accent/15 p-4 text-sm">
              <input type="checkbox" className="mt-1 size-5" checked={doctorCleared} onChange={(e) => setDoctorCleared(e.target.checked)} />
              <span>Ο γιατρός μου έχει πει ότι μπορώ να ξεκινήσω τρέξιμο.</span>
            </label>
          )}
        </Section>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center justify-between">
        {step > 0 ? <button onClick={() => setStep(step - 1)} className="text-muted-foreground">Πίσω</button> : <span />}
        <button onClick={next} disabled={pending} className="rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground disabled:opacity-50">
          {step < STEPS.length - 1 ? "Συνέχεια" : "Φτιάξε το πρόγραμμά μου"}
        </button>
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Choice({ selected, onClick, label, hint }: { selected: boolean; onClick: () => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`rounded-xl border px-4 py-3 text-left ${selected ? "border-primary bg-primary/10" : "border-border"}`}>
      <span className="block font-medium">{label}</span>
      {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
    </button>
  );
}
