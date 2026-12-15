"use client";

import { useState, useTransition } from "react";
import { connectIntervals, disconnectIntervals, syncNow, type Result } from "./actions";

export function IntervalsForm({ connected }: { connected: boolean }) {
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>) => start(async () => setResult(await fn()));

  return (
    <div className="flex flex-col gap-4">
      {connected ? (
        <div className="flex flex-wrap gap-3">
          <button disabled={pending} onClick={() => run(syncNow)}
            className="rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">
            {pending ? "Συγχρονισμός…" : "Συγχρονισμός τώρα"}
          </button>
          <button disabled={pending} onClick={() => run(disconnectIntervals)}
            className="rounded-full border border-border px-5 py-3 text-muted-foreground disabled:opacity-50">
            Αποσύνδεση
          </button>
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(() => connectIntervals({ apiKey: String(f.get("apiKey") ?? ""), athleteId: String(f.get("athleteId") ?? "") }));
        }}>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">API key</span>
            <input name="apiKey" required autoComplete="off" className="rounded-xl border border-border px-4 py-3 font-mono text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Athlete ID (προαιρετικό, π.χ. i12345)</span>
            <input name="athleteId" autoComplete="off" className="rounded-xl border border-border px-4 py-3 font-mono text-base" />
          </label>
          <button disabled={pending} className="self-start rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">
            {pending ? "Σύνδεση…" : "Σύνδεση"}
          </button>
        </form>
      )}
      {result && <p className={`text-sm ${result.ok ? "text-primary" : "text-destructive"}`}>{result.message}</p>}
    </div>
  );
}
