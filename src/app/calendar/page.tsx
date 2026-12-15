import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";
import { describeManual } from "@/lib/manual";
import { summarize } from "../today/format";
import { MonthCalendar, type CalendarItem } from "./month-calendar";

export const instant = false;

export default async function CalendarPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.runnerProfile).where(eq(schema.runnerProfile.userId, user.id));
  if (!profile) redirect("/onboarding");

  const today = todayIso();
  const sessions = await db.select().from(schema.plannedSession).where(eq(schema.plannedSession.userId, user.id))
    .orderBy(asc(schema.plannedSession.date));
  const acts = await db.select().from(schema.activity).where(eq(schema.activity.userId, user.id));
  const bySession = new Map(acts.filter((a) => a.sessionId).map((a) => [a.sessionId!, a]));

  const items: CalendarItem[] = [
    ...sessions.map((s): CalendarItem => {
      const a = bySession.get(s.id);
      return {
        id: s.id, kind: s.purpose === "manual" ? "manual" : "session", date: s.date, title: s.title,
        lines: s.structure ? describeManual(s.structure) : summarize(s.steps),
        minutes: Math.round(s.steps.reduce((t, x) => t + x.durationSec, 0) / 60),
        status: a ? "done" : s.date < today ? "missed" : "planned",
        done: a ? { minutes: Math.round(a.durationSec / 60), km: a.distanceKm, hr: a.avgHr } : null,
      };
    }),
    ...acts.filter((a) => !a.sessionId).map((a): CalendarItem => ({
      id: a.id, kind: "extra", date: a.date, title: a.name ?? "Τρέξιμο", lines: [],
      minutes: Math.round(a.durationSec / 60), status: "done",
      done: { minutes: Math.round(a.durationSec / 60), km: a.distanceKm, hr: a.avgHr },
    })),
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <AppNav />
      <h1 className="text-3xl font-semibold">Ημερολόγιο</h1>
      <MonthCalendar items={items} today={today} advanced={profile.advanced} />
    </main>
  );
}
