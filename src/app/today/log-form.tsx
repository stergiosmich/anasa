"use client";

import { useState, useTransition } from "react";
import { logActivity } from "./actions";

const FEELS = ["Πολύ εύκολο", "Άνετο", "Κανονικό", "Δύσκολο", "Πολύ δύσκολο"];

export function LogForm({ sessionId }: { sessionId: string }) {
  const [feel, setFeel] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!feel) return setMsg("Πες μας πώς ένιωσες.");
    const f = new FormData(e.currentTarget);
    const num = (k: string) => (f.get(k) ? Number(String(f.get(k)).replace(",", ".")) : null);
    start(async () => {
      const res = await logActivity({
        sessionId, minutes: num("minutes") ?? 0, distanceKm: num("distance") ?? 0,
        avgHr: num("hr"), runMinutes: num("runMinutes"), feel,
      });
      setMsg(res.message);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-border p-5">
      <h3 className="font-medium">Πώς πήγε;</h3>
      <div className="grid grid-cols-2 gap-3">
        <Num name="minutes" label="Συνολικός χρόνος (λεπτά)" required />
        <Num name="distance" label="Απόσταση (χλμ)" required />
        <Num name="runMinutes" label="Από αυτά, λεπτά τρεξίματος" />
        <Num name="hr" label="Μέσοι παλμοί" />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">Πώς ένιωσες;</span>
        <div className="grid grid-cols-5 gap-1">
          {FEELS.map((label, i) => (
            <button key={label} type="button" onClick={() => setFeel(i + 1)} aria-pressed={feel === i + 1}
              className={`rounded-lg border px-1 py-2 text-xs ${feel === i + 1 ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {msg && <p className="text-sm text-primary">{msg}</p>}
      <button disabled={pending} className="rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">Καταγραφή</button>
    </form>
  );
}

function Num({ name, label, required }: { name: string; label: string; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input name={name} inputMode="decimal" required={required} className="rounded-xl border border-border px-3 py-2 text-base" />
    </label>
  );
}
