"use client";

import { useState, useTransition } from "react";
import { updateProfile, type Result } from "./actions";

export interface ProfileValues {
  name: string;
  weightKg: number | null;
  heightCm: number | null;
  restHr: number | null;
  maxHr: number | null;
  lthr: number | null;
}

const FIELDS: { key: keyof ProfileValues; label: string; unit?: string; hint?: string }[] = [
  { key: "name", label: "Όνομα" },
  { key: "weightKg", label: "Βάρος", unit: "κιλά" },
  { key: "heightCm", label: "Ύψος", unit: "εκ." },
  { key: "restHr", label: "Παλμοί ηρεμίας", unit: "bpm", hint: "Μέτρησέ τους το πρωί πριν σηκωθείς" },
  { key: "maxHr", label: "Μέγιστοι παλμοί", unit: "bpm" },
  { key: "lthr", label: "Παλμοί κατωφλίου (LTHR)", unit: "bpm", hint: "Αν τους ξέρεις από τεστ" },
];

export function ProfileForm({ initial }: { initial: ProfileValues }) {
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const raw = Object.fromEntries(FIELDS.map(({ key }) => [key, String(f.get(key) ?? "").replace(",", ".")]));
      start(async () => setResult(await updateProfile(raw)));
    }}>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ key, label, unit, hint }) => (
          <label key={key} className={`flex flex-col gap-1 text-sm ${key === "name" ? "col-span-2" : ""}`}>
            <span className="text-muted-foreground">{label}{unit ? ` (${unit})` : ""}</span>
            <input name={key} defaultValue={initial[key] ?? ""} inputMode={key === "name" ? "text" : "decimal"}
              className="rounded-xl border border-border px-4 py-3 text-base" />
            {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
          </label>
        ))}
      </div>
      <button disabled={pending} className="self-start rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50">
        {pending ? "Αποθήκευση…" : "Αποθήκευση"}
      </button>
      {result && <p className={`text-sm ${result.ok ? "text-primary" : "text-destructive"}`}>{result.message}</p>}
    </form>
  );
}
