import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { outcome, plannedDurationSec } from "@/lib/coach";
import { toActivity, toSession } from "@/lib/coach-store";
import { describeManual } from "@/lib/manual";
import { paceText } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { fmtDate, summarize } from "../../today/format";

export const instant = false;

const FEEL = ["", "Πολύ εύκολο", "Άνετο", "Κανονικό", "Δύσκολο", "Πολύ δύσκολο"];

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [a] = await db.select().from(schema.activity).where(and(eq(schema.activity.id, id), eq(schema.activity.userId, user.id)));
  if (!a) notFound();
  const [s] = a.sessionId ? await db.select().from(schema.plannedSession).where(eq(schema.plannedSession.id, a.sessionId)) : [];
  const [b] = await db.select().from(schema.baseline).where(eq(schema.baseline.userId, user.id)).orderBy(desc(schema.baseline.updated)).limit(1);
  const o = s && b && s.purpose !== "manual" ? outcome(toSession(s), toActivity(a), b) : null;

  const stats: [string, string][] = [
    ["Χρόνος", `${Math.round(a.durationSec / 60)}′`],
    ["Απόσταση", `${a.distanceKm} χλμ`],
    ["Ρυθμός", paceText(a.durationSec, a.distanceKm)],
    ["Παλμοί", a.avgHr ? `${a.avgHr} bpm` : "—"],
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-8 px-6 py-12">
      <AppNav />
      <div>
        <Link href="/progress" className="text-sm text-muted-foreground">← Πρόοδος</Link>
        <h1 className="mt-2 text-3xl font-semibold">{a.name ?? s?.title ?? "Τρέξιμο"}</h1>
        <p className="capitalize text-muted-foreground">{fmtDate(a.date)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {stats.map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className="font-mono text-xl font-semibold">{v}</div>
          </div>
        ))}
      </div>
      {a.feel && <p className="text-sm">Πώς ένιωσες: <span className="text-muted-foreground">{FEEL[a.feel]}</span></p>}

      {s && (
        <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <h2 className="font-medium">Σε σχέση με το πλάνο</h2>
          <p className="text-sm text-muted-foreground">{s.title} · {Math.round(plannedDurationSec(s.steps) / 60)}′ προγραμματισμένα</p>
          <ul className="text-sm text-muted-foreground">
            {(s.structure ? describeManual(s.structure) : summarize(s.steps)).map((l) => <li key={l}>{l}</li>)}
          </ul>
          {o && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Ολοκλήρωση</dt><dd className="font-mono">{Math.round(o.completion * 100)}%</dd>
              {o.response != null && <><dt className="text-muted-foreground">Απόκριση σώματος</dt><dd className="font-mono">{Math.round(o.response * 100)}% του συνηθισμένου</dd></>}
              <dt className="text-muted-foreground">Coach</dt>
              <dd className={o.flagged ? "text-accent" : "text-primary"}>{o.reason ?? "Όλα καλά"}</dd>
            </dl>
          )}
        </section>
      )}
    </main>
  );
}
