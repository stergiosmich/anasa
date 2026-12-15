import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";
import { WorkoutEditor } from "../editor";

export const instant = false;

export default async function NewWorkoutPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requireUser();
  const [p] = await db.select().from(schema.runnerProfile).where(eq(schema.runnerProfile.userId, user.id));
  if (!p?.advanced) redirect("/settings");
  const { date } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <AppNav />
      <h1 className="text-3xl font-semibold">Νέα προπόνηση</h1>
      <WorkoutEditor date={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso()} />
    </main>
  );
}
