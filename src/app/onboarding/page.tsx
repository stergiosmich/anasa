import { requireUser } from "@/lib/session";
import { Wizard } from "./wizard";

// Reads the session on every request, so it can't be prerendered.
export const instant = false;

export default async function OnboardingPage() {
  await requireUser();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-8 px-6 py-12">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">Anasa</p>
      <Wizard />
    </main>
  );
}
