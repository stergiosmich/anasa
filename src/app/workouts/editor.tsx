"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  buildManualSteps, emptyStructure, newId, newRow, newSection, ROW_KINDS, totals, ZONES,
  type ManualRow, type ManualSection, type ManualStructure,
} from "@/lib/manual";
import { deleteWorkout, saveWorkout } from "./actions";

const field = "w-full rounded-lg border border-border px-3 py-2 text-sm";
const small = "text-xs text-muted-foreground";
const iconBtn = "rounded-md px-2 py-1 text-muted-foreground hover:bg-muted disabled:opacity-30";

const fmt = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")} ώρ.` : `${m}′`;
};

export interface EditorProps {
  id?: string;
  date: string;
  title?: string;
  notes?: string;
  structure?: ManualStructure;
}

/** Editor for the runner's own workouts: sections with repeats, steps by time or distance, optional targets. */
export function WorkoutEditor(props: EditorProps) {
  const router = useRouter();
  const [date, setDate] = useState(props.date);
  const [title, setTitle] = useState(props.title ?? "");
  const [notes, setNotes] = useState(props.notes ?? "");
  const [sections, setSections] = useState<ManualSection[]>(props.structure?.sections ?? emptyStructure().sections);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const structure: ManualStructure = { version: 1, sections };

  let summary: string | null = null;
  try {
    const steps = buildManualSteps(structure);
    const t = totals(steps);
    summary = `${steps.length} βήματα · ${fmt(t.durationSec)} · ~${t.km} χλμ`;
  } catch { /* draft not complete yet */ }

  const setSection = (id: string, patch: Partial<ManualSection>) =>
    setSections((all) => all.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const setRow = (sid: string, rid: string, patch: Partial<ManualRow>) =>
    setSections((all) => all.map((s) => (s.id === sid ? { ...s, rows: s.rows.map((r) => (r.id === rid ? { ...r, ...patch } : r)) } : s)));
  const swap = <T,>(list: T[], i: number, j: number) => {
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j]!, next[i]!];
    return next;
  };

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await saveWorkout({ id: props.id, date, title, notes, structure });
      if (!r.ok) return setError(r.message);
      router.push("/calendar");
    });
  }

  function remove() {
    if (!props.id) return;
    start(async () => {
      const r = await deleteWorkout(props.id!);
      if (!r.ok) return setError(r.message);
      router.push("/calendar");
    });
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1"><span className={small}>Ημερομηνία</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
        <label className="flex flex-col gap-1"><span className={small}>Όνομα</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="π.χ. Διαστήματα 400άρια" className={field} /></label>
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">Βήματα</h2>
        <output className="font-mono text-sm text-primary">{summary ?? "—"}</output>
      </div>

      {sections.map((sec, si) => (
        <section key={sec.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Όνομα ενότητας" value={sec.label} onChange={(e) => setSection(sec.id, { label: e.target.value })}
              className={`${field} max-w-48 font-semibold`} />
            {sec.role === "main" && <label className="flex items-center gap-2 text-sm">
              <input type="number" min={1} max={50} value={sec.repeats || ""} aria-label="Επαναλήψεις"
                onChange={(e) => setSection(sec.id, { repeats: Number(e.target.value) })} className={`${field} w-16`} />
              <span className="text-muted-foreground">φορές</span>
            </label>}
            <div className="ml-auto flex">
              <button type="button" className={iconBtn} disabled={si === 0} onClick={() => setSections((a) => swap(a, si, si - 1))} aria-label="Πάνω">↑</button>
              <button type="button" className={iconBtn} disabled={si === sections.length - 1} onClick={() => setSections((a) => swap(a, si, si + 1))} aria-label="Κάτω">↓</button>
              <button type="button" className={iconBtn} aria-label="Αντίγραφο"
                onClick={() => setSections((a) => [...a.slice(0, si + 1), { ...sec, id: newId(), rows: sec.rows.map((r) => ({ ...r, id: newId() })) }, ...a.slice(si + 1)])}>⧉</button>
              <button type="button" className={`${iconBtn} text-destructive`} aria-label="Διαγραφή ενότητας"
                onClick={() => setSections((a) => a.filter((s) => s.id !== sec.id))}>✕</button>
            </div>
          </div>

          {sec.rows.map((row, ri) => (
            <div key={row.id} className="flex flex-col gap-3 rounded-xl border border-border border-l-4 border-l-primary p-3">
              <div className="flex items-center gap-2">
                <select value={row.kind} aria-label="Είδος βήματος" className={`${field} max-w-36`}
                  onChange={(e) => setRow(sec.id, row.id, { kind: e.target.value as ManualRow["kind"], ...(e.target.value === "rest" ? { mode: "time" } : {}) })}>
                  {ROW_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
                <input value={row.label} onChange={(e) => setRow(sec.id, row.id, { label: e.target.value })} placeholder="Όνομα (προαιρετικό)"
                  aria-label="Όνομα βήματος" className={field} />
                <button type="button" className={iconBtn} disabled={ri === 0}
                  onClick={() => setSection(sec.id, { rows: swap(sec.rows, ri, ri - 1) })} aria-label="Πάνω">↑</button>
                <button type="button" className={`${iconBtn} text-destructive`} aria-label="Διαγραφή βήματος"
                  onClick={() => setSection(sec.id, { rows: sec.rows.filter((r) => r.id !== row.id) })}>✕</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1"><span className={small}>Μέτρηση</span>
                  <select value={row.mode} disabled={row.kind === "rest"} className={field}
                    onChange={(e) => setRow(sec.id, row.id, { mode: e.target.value as ManualRow["mode"], amount: "" })}>
                    <option value="time">Χρόνος</option><option value="distance">Απόσταση</option>
                  </select></label>
                <label className="flex flex-col gap-1"><span className={small}>{row.mode === "time" ? "Λεπτά ή mm:ss" : "Χιλιόμετρα"}</span>
                  <input required value={row.amount} inputMode={row.mode === "time" ? "text" : "decimal"} placeholder={row.mode === "time" ? "10 ή 1:30" : "0.4"}
                    onChange={(e) => setRow(sec.id, row.id, { amount: e.target.value })} className={`${field} font-mono`} /></label>
              </div>
              {row.kind !== "rest" && (
                <details open={!!(row.zone || row.pace || row.hrMin)} className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">Στόχος (ζώνη, ρυθμός ή παλμοί)</summary>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1"><span className={small}>Ζώνη</span>
                    <select value={row.zone} className={field} onChange={(e) => setRow(sec.id, row.id, { zone: e.target.value as ManualRow["zone"] })}>
                      <option value="">—</option>
                      {ZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
                    </select></label>
                  <label className="flex flex-col gap-1"><span className={small}>Ρυθμός /χλμ (γρήγορος–αργός)</span>
                    <span className="flex gap-1">
                      <input value={row.pace} placeholder="6:00" onChange={(e) => setRow(sec.id, row.id, { pace: e.target.value })} className={`${field} font-mono`} />
                      <input value={row.paceSlow} placeholder="6:20" onChange={(e) => setRow(sec.id, row.id, { paceSlow: e.target.value })} className={`${field} font-mono`} />
                    </span></label>
                  <label className="col-span-2 flex flex-col gap-1 sm:col-span-1"><span className={small}>Παλμοί (από–έως)</span>
                    <span className="flex gap-1">
                      <input type="number" value={row.hrMin} placeholder="130" onChange={(e) => setRow(sec.id, row.id, { hrMin: e.target.value })} className={`${field} font-mono`} />
                      <input type="number" value={row.hrMax} placeholder="145" onChange={(e) => setRow(sec.id, row.id, { hrMax: e.target.value })} className={`${field} font-mono`} />
                    </span></label>
                  </div>
                </details>
              )}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" className="rounded-full border border-border px-3 py-1"
              onClick={() => setSection(sec.id, { rows: [...sec.rows, newRow(sec.role === "main" ? "run" : sec.role)] })}>+ Βήμα</button>
            {sec.role === "main" && <button type="button" className="rounded-full border border-border px-3 py-1"
              onClick={() => setSection(sec.id, { rows: [...sec.rows, { ...newRow("walk"), amount: "1:30" }] })}>+ Περπάτημα</button>}
            {sec.repeats > 1 && <label className="flex items-center gap-2 text-muted-foreground">
              <input type="checkbox" checked={sec.recoveryAfterLast} onChange={(e) => setSection(sec.id, { recoveryAfterLast: e.target.checked })} />
              Διάλειμμα και μετά την τελευταία</label>}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" className="rounded-full border border-border px-4 py-2" onClick={() => setSections((a) => [...a, newSection("main")])}>+ Ενότητα</button>
        {!sections.some((s) => s.role === "warmup") && <button type="button" className="rounded-full border border-border px-4 py-2"
          onClick={() => setSections((a) => [newSection("warmup"), ...a])}>+ Ζέσταμα</button>}
        {!sections.some((s) => s.role === "cooldown") && <button type="button" className="rounded-full border border-border px-4 py-2"
          onClick={() => setSections((a) => [...a, newSection("cooldown")])}>+ Χαλάρωμα</button>}
      </div>

      <label className="flex flex-col gap-1"><span className={small}>Σημειώσεις (προαιρετικό)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className={`${field} min-h-20`} /></label>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center gap-3 border-t border-border pt-4">
        <button disabled={pending} className="rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground disabled:opacity-50">
          {pending ? "Αποθήκευση…" : props.id ? "Αποθήκευση" : "Δημιουργία"}
        </button>
        {props.id && <button type="button" disabled={pending} onClick={remove} className="text-sm text-destructive underline underline-offset-4">Διαγραφή</button>}
      </div>
      <p className={small}>Μετά την αποθήκευση πάει αυτόματα στο ρολόι, αν έχεις συνδέσει το Intervals.icu.</p>
    </form>
  );
}
