"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { maybeAdapt, startPlan } from "@/lib/coach-store";
import { exportUpcomingQuietly } from "@/lib/intervals/sync";
import { requireUser } from "@/lib/session";

const logSchema = z.object({
  sessionId: z.string().min(1),
  minutes: z.number().positive().max(600),
  distanceKm: z.number().min(0).max(100),
  avgHr: z.number().int().min(60).max(230).nullable(),
  runMinutes: z.number().min(0).max(600).nullable(),
  feel: z.number().int().min(1).max(5),
});

export type LogInput = z.infer<typeof logSchema>;

export async function logActivity(input: LogInput): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const data = logSchema.parse(input);
  const [session] = await db.select().from(schema.plannedSession)
    .where(and(eq(schema.plannedSession.id, data.sessionId), eq(schema.plannedSession.userId, user.id)));
  if (!session) return { ok: false, message: "Δεν βρέθηκε η προπόνηση" };

  await db.insert(schema.activity).values({
    id: crypto.randomUUID(), userId: user.id, sessionId: session.id, date: session.date,
    durationSec: Math.round(data.minutes * 60), distanceKm: data.distanceKm, avgHr: data.avgHr,
    runSec: data.runMinutes == null ? null : Math.round(data.runMinutes * 60), feel: data.feel, source: "manual",
  });

  const message = session.purpose === "test" ? await startPlan(user.id) : await maybeAdapt(user.id);
  await exportUpcomingQuietly(user.id);
  revalidatePath("/today");
  return { ok: true, message };
}
