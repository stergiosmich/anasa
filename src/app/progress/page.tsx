import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { paceText, periods } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";
import { fmtDate } from "../today/format";

export const instant = false;

const SOURCE: Record<string, string> = { manual: "Χειροκίνητα", intervals: "Ρολόι" };

export default async function ProgressPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const user = await requireUser();
  const mode = (await searchParams).m === "month" ? "month" : "week";
  const today = todayIso();
  const acts = await db.select().from(schema.activity).where(eq(schema.activity.userId, user.id)).orderBy(desc(schema.activity.date));
  const sessions = await db.select({ id: schema.plannedSession.id, date: schema.plannedSession.date, title: schema.plannedSession.title })
    .from(schema.plannedSession).where(eq(schema.plannedSession.userId, user.id));
  const doneIds = new Set(acts.map((a) => a.sessionId));
  const titleOf = new Map(sessions.map((s) => [s.id, s.title]));

  const rows = periods(acts, sessions.map((s) => ({ date: s.date, done: doneIds.has(s.id) })), mode, today, mode === "week" ? 12 : 6);
  const current = rows.at(-1)!;
  const maxMin = Math.max(30, ...rows.map((r) => r.minutes));
  const totalKm = Math.round(acts.reduce((t, a) => t + a.distanceKm, 0) * 10) / 10;

  const cards: [string, string][] = [
    ["Τρεξίματα", String(current.runs)],
    ["Χρόνος", `${current.minutes}′`],
    ["Απόσταση", `${current.km} χλμ`],
    ["Συνέπεια", current.planned ? `${current.done}/${current.planned}` : "—"],
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <AppNav />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Πρόοδος</h1>
          <p className="font-mono text-sm text-muted-foreground">{acts.length} τρεξίματα · {totalKm} χλμ συνολικά</p>
        </div>
        <div className="flex gap-1 text-sm">
          {(["week", "month"] as const).map((m) => (
            <Link key={m} href={m === "week" ? "/progress" : "/progress?m=month"}
              className={`rounded-full px-4 py-2 ${mode === m ? "bg-primary text-primary-foreground" : "border border-border"}`}>
              {m === "week" ? "Εβδομάδα" : "Μήνας"}
            </Link>
          ))}
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm text-muted-foreground">{current.longLabel}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cards.map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="font-mono text-2xl font-semibold">{value}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm text-muted-foreground">Λεπτά τρεξίματος ανά {mode === "week" ? "εβδομάδα" : "μήνα"}</h2>
        <div className="flex h-40 items-end gap-1">
          {rows.map((r) => (
            <div key={r.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${r.longLabel}: ${r.minutes}′, ${r.done}/${r.planned}`}>
              <span className="font-mono text-[10px] text-muted-foreground">{r.minutes || ""}</span>
              <div className={`w-full rounded-t ${r.key === current.key ? "bg-primary" : "bg-primary/50"}`}
                style={{ height: `${(r.minutes / maxMin) * 100}%`, minHeight: r.minutes ? 2 : 0 }} />
            </div>
          ))}
        </div>
        <div className="flex gap-1">
          {rows.map((r) => <span key={r.key} className="flex-1 text-center font-mono text-[10px] text-muted-foreground">{r.label}</span>)}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Ιστορικό</h2>
        {acts.length === 0 && <p className="text-sm text-muted-foreground">Δεν έχεις καταγράψει τρέξιμο ακόμα.</p>}
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {acts.slice(0, 50).map((a) => (
            <li key={a.id}>
              <Link href={`/activities/${a.id}`} className="flex items-center gap-3 p-4 hover:bg-muted">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{a.name ?? (a.sessionId ? titleOf.get(a.sessionId) : null) ?? "Τρέξιμο"}</span>
                  <span className="text-xs capitalize text-muted-foreground">{fmtDate(a.date)} · {SOURCE[a.source] ?? a.source}</span>
                </div>
                <div className="text-right font-mono text-sm">
                  <div>{Math.round(a.durationSec / 60)}′ · {a.distanceKm} χλμ</div>
                  <div className="text-xs text-muted-foreground">{paceText(a.durationSec, a.distanceKm)}{a.avgHr ? ` · ${a.avgHr} bpm` : ""}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
