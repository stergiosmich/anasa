import { and, asc, eq, gte, lte } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { addDays } from "@/lib/coach";
import { AppNav } from "@/components/app-nav";
import { describeManual } from "@/lib/manual";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";
import { fmtDate, summarize } from "./format";
import { LogForm } from "./log-form";

// Reads the session on every request, so it can't be prerendered.
export const instant = false;

const PURPOSE_NOTE = {
  discovery: "Γνωριμία: τρέξε όσο νιώθεις άνετα και περπάτα όποτε το χρειαστείς. Δεν υπάρχει σωστό ή λάθος.",
  test: "Σταθερό 20λεπτο: σε ρυθμό που μπορείς να μιλάς. Από αυτό φτιάχνουμε το πρόγραμμά σου.",
  manual: "Δική σου προπόνηση.",
  plan: "Τα διαστήματα τρεξίματος να είναι σε ρυθμό που μπορείς να μιλάς. Αν δυσκολευτείς, περπάτα λίγο παραπάνω.",
} as const;

export default async function TodayPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.runnerProfile).where(eq(schema.runnerProfile.userId, user.id));
  if (!profile || !profile.healthScreenOk) redirect("/onboarding");

  const today = todayIso();
  const sessions = await db.select().from(schema.plannedSession)
    .where(and(eq(schema.plannedSession.userId, user.id), gte(schema.plannedSession.date, addDays(today, -3)),
      lte(schema.plannedSession.date, addDays(today, 14))))
    .orderBy(asc(schema.plannedSession.date));
  const logged = new Set((await db.select({ sessionId: schema.activity.sessionId }).from(schema.activity)
    .where(and(eq(schema.activity.userId, user.id), gte(schema.activity.date, addDays(today, -3)))))
    .map((a) => a.sessionId));

  // Recent sessions not yet logged can still be filled in; the next one is shown as "up next".
  const toLog = sessions.filter((s) => s.date <= today && !logged.has(s.id));
  const upcoming = sessions.filter((s) => s.date > today || (s.date === today && !logged.has(s.id)));
  const next = upcoming[0];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-10 px-6 py-12">
      <AppNav />
      <h1 className="text-3xl font-semibold">Γεια σου, {user.name.split(" ")[0]}</h1>

      {next ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-primary/10 p-6">
          <p className="text-sm text-primary">{next.date === today ? "Σήμερα" : fmtDate(next.date)}</p>
          <h2 className="text-2xl font-semibold">{next.title}</h2>
          <ul className="flex flex-col gap-1 text-muted-foreground">
            {(next.structure ? describeManual(next.structure) : summarize(next.steps)).map((l) => <li key={l}>{l}</li>)}
          </ul>
          <p className="text-sm text-muted-foreground">{next.purpose === "manual" ? next.notes : PURPOSE_NOTE[next.purpose]}</p>
          <a href={`/api/sessions/${next.id}/fit`} className="self-start text-sm text-primary underline underline-offset-4">
            Κατέβασε για το ρολόι (.fit)
          </a>
        </section>
      ) : (
        <p className="text-muted-foreground">Δεν υπάρχει προγραμματισμένη προπόνηση. Ώρα για ξεκούραση.</p>
      )}

      {toLog.map((s) => (
        <section key={s.id} className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{s.date === today ? "Σημερινή" : fmtDate(s.date)} · {s.title}</p>
          <LogForm sessionId={s.id} />
        </section>
      ))}

      {upcoming.length > 1 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Επόμενες μέρες</h2>
          <ul className="divide-y divide-border">
            {upcoming.slice(1, 7).map((s) => (
              <li key={s.id} className="flex justify-between py-3 text-sm">
                <span className="capitalize text-muted-foreground">{fmtDate(s.date)}</span>
                <span>{s.title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
