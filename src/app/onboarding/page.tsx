import { requireUser } from "@/lib/session";
import { Wizard } from "./wizard";
import { Logo } from "@/components/logo";

// Reads the session on every request, so it can't be prerendered.
export const instant = false;

export default async function OnboardingPage() {
  await requireUser();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col gap-8 px-6 py-12">
      <Logo />
      <Wizard />
    </main>
  );
}
