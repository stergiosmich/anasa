import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/session";
import { AdvancedToggle } from "./advanced-toggle";
import { IntervalsForm } from "./intervals-form";
import { ProfileForm } from "./profile-form";

export const instant = false;

const when = (d: Date) => new Intl.DateTimeFormat("el-GR", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Athens",
}).format(d);

export default async function SettingsPage() {
  const user = await requireUser();
  const [link] = await db.select().from(schema.intervalsLink).where(eq(schema.intervalsLink.userId, user.id));
  const [profile] = await db.select().from(schema.runnerProfile).where(eq(schema.runnerProfile.userId, user.id));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-8 px-6 py-12">
      <AppNav />
      <h1 className="text-3xl font-semibold">Ρυθμίσεις</h1>

      {profile && (
        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold">Προφίλ</h2>
            <p className="text-sm text-muted-foreground">Οι παλμοί βοηθούν τον coach να καταλαβαίνει πόσο σε κούρασε κάθε τρέξιμο.</p>
          </div>
          <ProfileForm initial={{
            name: user.name, weightKg: profile.weightKg, heightCm: profile.heightCm,
            restHr: profile.restHr, maxHr: profile.maxHr, lthr: profile.lthr,
          }} />
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Ρολόι μέσω Intervals.icu</h2>
          <p className="text-sm text-muted-foreground">
            Τα τρεξίματα έρχονται αυτόματα από το ρολόι σου και οι προπονήσεις των επόμενων 2 εβδομάδων πάνε στο ρολόι.
            Λειτουργεί με Suunto, Garmin, COROS και ό,τι άλλο συνδέεται στο Intervals.icu.
          </p>
        </div>
        {link ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Λογαριασμός</dt><dd>{link.athleteName ?? link.athleteId}</dd>
            <dt className="text-muted-foreground">Τελευταίος συγχρ.</dt><dd className="font-mono">{link.lastSyncAt ? when(link.lastSyncAt) : "ποτέ"}</dd>
            {link.lastError && <><dt className="text-destructive">Σφάλμα</dt><dd className="text-destructive">{link.lastError}</dd></>}
          </dl>
        ) : (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Μπες στο intervals.icu → Settings.</li>
            <li>Στο «Developer Settings» πάτα «Generate» δίπλα στο API key.</li>
            <li>Αντίγραψέ το εδώ. Το κρατάμε κρυπτογραφημένο.</li>
          </ol>
        )}
        <IntervalsForm connected={!!link} />
      </section>

      {profile && (
        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold">Προχωρημένα</h2>
            <p className="text-sm text-muted-foreground">
              Για όσους ξέρουν ήδη τι θέλουν να τρέξουν. Οι δικές σου προπονήσεις δεν αλλάζουν το πλάνο του coach
              και πάνε κι αυτές στο ρολόι.
            </p>
          </div>
          <AdvancedToggle initial={profile.advanced} />
        </section>
      )}
    </main>
  );
}
