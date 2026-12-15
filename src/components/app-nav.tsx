import Link from "next/link";
import { Logo } from "@/components/logo";

const LINKS = [
  { href: "/today", label: "Σήμερα" },
  { href: "/calendar", label: "Ημερολόγιο" },
  { href: "/settings", label: "Ρυθμίσεις" },
];

/** Top bar of the signed-in app. */
export function AppNav() {
  return (
    <nav className="flex items-center justify-between">
      <Link href="/today"><Logo size={20} /></Link>
      <div className="flex gap-4 text-sm">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">{l.label}</Link>)}
      </div>
    </nav>
  );
}
