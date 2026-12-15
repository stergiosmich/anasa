"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { exportUpcomingQuietly } from "@/lib/intervals/sync";
import { buildManualSteps, ManualError, type ManualStructure } from "@/lib/manual";
import { requireUser } from "@/lib/session";

const input = z.object({
  id: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Διάλεξε ημερομηνία."),
  title: z.string().trim().max(80),
  notes: z.string().trim().max(1000),
  structure: z.custom<ManualStructure>((v) => !!v && typeof v === "object" && Array.isArray((v as ManualStructure).sections)),
});

export type SaveResult = { ok: true; id: string } | { ok: false; message: string };

async function isDone(sessionId: string) {
  const [a] = await db.select({ id: schema.activity.id }).from(schema.activity).where(eq(schema.activity.sessionId, sessionId)).limit(1);
  return !!a;
}

export async function saveWorkout(raw: z.input<typeof input>): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]!.message };
  const { id, date, title, notes, structure } = parsed.data;
  let steps;
  try {
    steps = buildManualSteps(structure);
  } catch (e) {
    return { ok: false, message: e instanceof ManualError ? e.message : "Κάτι δεν πήγε καλά με τα βήματα." };
  }
  const values = { date, title: title || "Δική μου προπόνηση", notes: notes || null, structure, steps };

  let savedId = id;
  if (id) {
    const mine = and(eq(schema.plannedSession.id, id), eq(schema.plannedSession.userId, user.id), eq(schema.plannedSession.purpose, "manual"));
    const [s] = await db.select({ id: schema.plannedSession.id }).from(schema.plannedSession).where(mine);
    if (!s) return { ok: false, message: "Δεν βρέθηκε η προπόνηση." };
    if (await isDone(id)) return { ok: false, message: "Η προπόνηση έχει γίνει και δεν αλλάζει πια." };
    await db.update(schema.plannedSession).set(values).where(mine);
  } else {
    savedId = crypto.randomUUID();
    await db.insert(schema.plannedSession).values({ id: savedId, userId: user.id, purpose: "manual", level: null, ...values });
  }
  await exportUpcomingQuietly(user.id);
  revalidatePath("/calendar");
  revalidatePath("/today");
  return { ok: true, id: savedId! };
}

export async function deleteWorkout(id: string): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  if (await isDone(id)) return { ok: false, message: "Η προπόνηση έχει γίνει και δεν σβήνεται." };
  await db.delete(schema.plannedSession).where(and(eq(schema.plannedSession.id, id),
    eq(schema.plannedSession.userId, user.id), eq(schema.plannedSession.purpose, "manual")));
  await exportUpcomingQuietly(user.id);
  revalidatePath("/calendar");
  revalidatePath("/today");
  return { ok: true, message: "Σβήστηκε." };
}
