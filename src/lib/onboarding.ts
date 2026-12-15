import { z } from "zod";

/** PAR-Q+ general health questions, in Greek. Any "yes" means: check with a doctor first. */
export const PARQ = [
  "Σου έχει πει ποτέ γιατρός ότι έχεις πρόβλημα με την καρδιά ή υψηλή πίεση;",
  "Νιώθεις πόνο στο στήθος όταν ξεκουράζεσαι, στις καθημερινές σου δραστηριότητες ή όταν γυμνάζεσαι;",
  "Έχεις χάσει την ισορροπία σου λόγω ζάλης ή έχεις χάσει τις αισθήσεις σου τους τελευταίους 12 μήνες;",
  "Έχεις διαγνωστεί με άλλη χρόνια πάθηση (εκτός από καρδιά ή πίεση);",
  "Παίρνεις φάρμακα για χρόνια πάθηση;",
  "Έχεις πρόβλημα σε οστά, αρθρώσεις ή μύες που μπορεί να χειροτερέψει με την άσκηση;",
  "Σου έχει πει γιατρός να γυμνάζεσαι μόνο με ιατρική παρακολούθηση;",
] as const;

export const GOALS = {
  run30: { label: "30 λεπτά συνεχόμενο τρέξιμο", hint: "Το πρώτο μεγάλο βήμα" },
  first5k: { label: "Τα πρώτα μου 5 χλμ", hint: "Χωρίς στάση, με τον δικό σου ρυθμό" },
  back10k: { label: "Επιστροφή στα 10 χλμ", hint: "Για όσους έτρεχαν παλιότερα" },
  half: { label: "Ημιμαραθώνιος (21 χλμ)", hint: "Για όσους τρέχουν ήδη άνετα 45′ και πάνω, 3-4 φορές την εβδομάδα" },
} as const;

/** The half-marathon plan needs a base: 45 minutes non-stop and at least 3 run days. */
export const HALF_MIN_RUN_SEC = 2700;
export const HALF_MIN_DAYS = 3;

export const LONGEST_RUN_OPTIONS = [
  { sec: 0, label: "Δεν τρέχω καθόλου ακόμα" },
  { sec: 60, label: "Περίπου 1 λεπτό" },
  { sec: 180, label: "2–5 λεπτά" },
  { sec: 600, label: "5–15 λεπτά" },
  { sec: 1200, label: "15–30 λεπτά" },
  { sec: 2400, label: "30–45 λεπτά" },
  { sec: 3600, label: "Πάνω από 45 λεπτά" },
] as const;

export const WEEKDAYS = ["Κυρ", "Δευ", "Τρι", "Τετ", "Πεμ", "Παρ", "Σαβ"] as const;

export const onboardingSchema = z.object({
  goal: z.enum(["run30", "first5k", "back10k", "half"]),
  runDays: z.array(z.number().int().min(0).max(6)).min(2, "Διάλεξε τουλάχιστον 2 μέρες").max(4, "Το πολύ 4 μέρες")
    .refine((d) => new Set(d).size === d.length, "Διπλή μέρα")
    .refine(noBackToBack, "Άφησε μια μέρα ξεκούραση ανάμεσα, όπου γίνεται"),
  longestRunSec: z.number().int().min(0).max(4 * 3600),
  restHr: z.number().int().min(35).max(110).nullable(),
  parq: z.array(z.boolean()).length(PARQ.length),
  /** Confirms a doctor cleared them, required only if any PAR-Q answer is yes. */
  doctorCleared: z.boolean(),
})
  .refine((d) => d.goal !== "half" || d.longestRunSec >= HALF_MIN_RUN_SEC,
    { message: "Για τον ημιμαραθώνιο χρειάζεται να τρέχεις ήδη 45′ χωρίς στάση. Ξεκίνα με τα 10 χλμ.", path: ["goal"] })
  .refine((d) => d.goal !== "half" || d.runDays.length >= HALF_MIN_DAYS,
    { message: "Για τον ημιμαραθώνιο διάλεξε 3 ή 4 μέρες.", path: ["runDays"] });

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** With 2 or 3 days there is always room for a rest day between runs; with 4 one pair may touch. */
function noBackToBack(days: number[]): boolean {
  const s = [...days].sort((a, b) => a - b);
  let touching = 0;
  s.forEach((d, i) => {
    const next = s[(i + 1) % s.length]!;
    if ((next - d + 7) % 7 === 1) touching++;
  });
  return touching <= (s.length >= 4 ? 1 : 0);
}

export function healthScreenOk(input: Pick<OnboardingInput, "parq" | "doctorCleared">): boolean {
  return input.parq.every((a) => !a) || input.doctorCleared;
}
