import Link from "next/link";

const LINKS = [
  { href: "/today", label: "Σήμερα" },
  { href: "/calendar", label: "Ημερολόγιο" },
  { href: "/settings", label: "Ρυθμίσεις" },
];

/** Top bar of the signed-in app. */
export function AppNav() {
  return (
    <nav className="flex items-center justify-between">
      <Link href="/today" className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">Anasa</Link>
      <div className="flex gap-4 text-sm">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">{l.label}</Link>)}
      </div>
    </nav>
  );
}
