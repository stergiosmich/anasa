"use client";

import { useState, useTransition } from "react";
import { setAdvanced } from "./actions";

export function AdvancedToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-sm">Δικές μου προπονήσεις με στάδια, ρυθμό και παλμούς</span>
      <input type="checkbox" className="size-5 accent-[var(--primary)]" checked={on} disabled={pending}
        onChange={(e) => { const v = e.target.checked; setOn(v); start(async () => { await setAdvanced(v); }); }} />
    </label>
  );
}
