import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/session";
import { WorkoutEditor } from "../editor";

export const instant = false;

export default async function EditWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [s] = await db.select().from(schema.plannedSession).where(and(eq(schema.plannedSession.id, id),
    eq(schema.plannedSession.userId, user.id), eq(schema.plannedSession.purpose, "manual")));
  if (!s?.structure) notFound();
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <AppNav />
      <h1 className="text-3xl font-semibold">Επεξεργασία</h1>
      <WorkoutEditor id={s.id} date={s.date} title={s.title} notes={s.notes ?? ""} structure={s.structure} />
    </main>
  );
}
