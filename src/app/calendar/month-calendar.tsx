"use client";

import { useState, useTransition } from "react";
import { moveSession } from "./actions";

export interface CalendarItem {
  id: string;
  /** A coach session, the runner's own workout, or a run that matched no session. */
  kind: "session" | "manual" | "extra";
  date: string;
  title: string;
  lines: string[];
  minutes: number;
  status: "planned" | "done" | "missed";
  done: { minutes: number; km: number; hr: number | null } | null;
}

const WEEKDAYS = ["Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ", "Κυρ"];
const DOT = { planned: "bg-info", done: "bg-primary", missed: "bg-destructive" } as const;
const STATUS = { planned: "Προγραμματισμένη", done: "Έγινε", missed: "Χάθηκε" } as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const longDate = (d: string) => new Intl.DateTimeFormat("el-GR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
  .format(new Date(`${d}T00:00:00Z`));

export function MonthCalendar({ items, today, advanced }: { items: CalendarItem[]; today: string; advanced: boolean }) {
  const [ym, setYm] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
  const [selected, setSelected] = useState(today);
  const [moving, setMoving] = useState<CalendarItem | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const first = new Date(Date.UTC(ym.y, ym.m, 1));
  const gridStart = new Date(first);
  gridStart.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(gridStart); d.setUTCDate(d.getUTCDate() + i); return iso(d); });
  const byDate = new Map<string, CalendarItem[]>();
  for (const it of items) byDate.set(it.date, [...(byDate.get(it.date) ?? []), it]);
  const month = iso(first).slice(0, 7);
  const monthItems = items.filter((i) => i.date.startsWith(month));
  const doneMin = monthItems.reduce((t, i) => t + (i.done?.minutes ?? 0), 0);
  const plannedCount = monthItems.filter((i) => i.kind !== "extra").length;
  const doneCount = monthItems.filter((i) => i.kind !== "extra" && i.status === "done").length;
  const shift = (n: number) => setYm(({ y, m }) => { const d = new Date(Date.UTC(y, m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const canMove = (it: CalendarItem) => it.kind !== "extra" && it.status === "planned";

  function move(it: CalendarItem, date: string) {
    setMoving(null);
    if (it.date === date) return;
    start(async () => {
      const r = await moveSession({ sessionId: it.id, date });
      setMsg(r.message || null);
      if (r.ok) setSelected(date);
    });
  }

  function pick(d: string) {
    if (moving) return move(moving, d);
    setSelected(d);
  }

  const dayItems = byDate.get(selected) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => shift(-1)} className="rounded-full border border-border px-4 py-2" aria-label="Προηγούμενος μήνας">‹</button>
        <div className="text-center">
          <div className="font-semibold capitalize">
            {first.toLocaleDateString("el-GR", { month: "long", year: "numeric", timeZone: "UTC" })}
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            {doneCount}/{plannedCount} προπονήσεις · {doneMin}′ τρέξιμο
          </div>
        </div>
        <button onClick={() => shift(1)} className="rounded-full border border-border px-4 py-2" aria-label="Επόμενος μήνας">›</button>
      </div>

      {moving && (
        <p className="rounded-xl bg-accent/15 p-3 text-sm">
          Διάλεξε τη νέα μέρα για «{moving.title}».{" "}
          <button onClick={() => setMoving(null)} className="underline">Άκυρο</button>
        </p>
      )}

      <div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {days.map((d) => {
            const list = byDate.get(d) ?? [];
            const inMonth = d.startsWith(month);
            const target = moving && d >= today;
            return (
              <button key={d} type="button" onClick={() => pick(d)} disabled={!!moving && !target}
                onDragOver={(e) => { if (d >= today) { e.preventDefault(); setOver(d); } }}
                onDragLeave={() => setOver((o) => (o === d ? null : o))}
                onDrop={(e) => {
                  e.preventDefault(); setOver(null);
                  const it = items.find((x) => x.id === e.dataTransfer.getData("text/session"));
                  if (it) move(it, d);
                }}
                className={[
                  "flex min-h-16 flex-col items-stretch gap-1 rounded-lg border p-1 text-left sm:min-h-24",
                  inMonth ? "" : "opacity-40",
                  d === selected ? "border-primary" : "border-border",
                  d === today ? "bg-primary/10" : "",
                  over === d || (target && list.length === 0) ? "border-dashed border-accent" : "",
                ].join(" ")}>
                <span className={`font-mono text-xs ${d === today ? "text-primary" : "text-muted-foreground"}`}>{Number(d.slice(8))}</span>
                {list.map((it) => (
                  <span key={it.id} draggable={canMove(it)}
                    onDragStart={(e) => { e.dataTransfer.setData("text/session", it.id); e.dataTransfer.effectAllowed = "move"; }}
                    className="flex items-center gap-1 rounded bg-muted px-1 py-0.5 text-[10px] leading-tight sm:text-xs">
                    <span className={`size-1.5 shrink-0 rounded-full ${DOT[it.status]}`} />
                    <span className="truncate font-mono">{it.done?.minutes ?? it.minutes}′</span>
                    <span className="hidden truncate sm:inline">{it.kind === "extra" ? it.title : ""}</span>
                  </span>
                ))}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
          {(["planned", "done", "missed"] as const).map((s) => (
            <span key={s} className="flex items-center gap-1"><span className={`size-2 rounded-full ${DOT[s]}`} />{STATUS[s]}</span>
          ))}
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium capitalize">{longDate(selected)}</h2>
        {dayItems.length === 0 && <p className="text-sm text-muted-foreground">Ξεκούραση.</p>}
        {dayItems.map((it) => (
          <article key={it.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">{it.title}</h3>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className={`size-2 rounded-full ${DOT[it.status]}`} />
                {it.kind === "extra" ? "Εκτός πλάνου" : it.kind === "manual" ? `Δική σου · ${STATUS[it.status]}` : STATUS[it.status]}
              </span>
            </div>
            {it.lines.length > 0 && <ul className="text-sm text-muted-foreground">{it.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
            {it.done && (
              <p className="font-mono text-sm">
                {it.done.minutes}′ · {it.done.km} χλμ{it.done.hr ? ` · ${it.done.hr} bpm` : ""}
              </p>
            )}
            {canMove(it) && (
              <div className="flex flex-wrap gap-4 text-sm">
                <button disabled={pending} onClick={() => { setMoving(it); setMsg(null); }} className="text-primary underline underline-offset-4">
                  Μετακίνηση
                </button>
                {it.kind === "manual" && <a href={`/workouts/${it.id}`} className="text-primary underline underline-offset-4">Επεξεργασία</a>}
                <a href={`/api/sessions/${it.id}/fit`} className="text-muted-foreground underline underline-offset-4">.fit</a>
              </div>
            )}
          </article>
        ))}
        {advanced && selected >= today && (
          <a href={`/workouts/new?date=${selected}`} className="self-start rounded-full border border-border px-4 py-2 text-sm">
            + Δική μου προπόνηση εδώ
          </a>
        )}
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      </section>
    </div>
  );
}
