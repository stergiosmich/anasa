import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";
import { db, schema } from "@/db";
import { Logo } from "@/components/logo";
import { auth } from "@/lib/auth";

const LINKS = [
  { href: "/today", label: "Σήμερα" },
  { href: "/calendar", label: "Ημερολόγιο" },
  { href: "/progress", label: "Πρόοδος" },
  { href: "/settings", label: "Ρυθμίσεις" },
];

/** Top bar of the signed-in app. The "new workout" link shows only in advanced mode. */
export async function AppNav() {
  const session = await auth.api.getSession({ headers: await headers() });
  const [p] = session
    ? await db.select({ advanced: schema.runnerProfile.advanced }).from(schema.runnerProfile)
      .where(eq(schema.runnerProfile.userId, session.user.id))
    : [];
  return (
    <nav className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Link href="/today"><Logo size={20} /></Link>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {LINKS.map((l) => <Link key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground">{l.label}</Link>)}
        {p?.advanced && (
          <Link href="/workouts/new" className="rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground">+ Προπόνηση</Link>
        )}
      </div>
    </nav>
  );
}
