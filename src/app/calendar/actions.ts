"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { exportUpcomingQuietly } from "@/lib/intervals/sync";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";

const input = z.object({ sessionId: z.string().min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/**
 * Moves a planned session to another day. If that day already has a session that is not done,
 * the two swap places, so the number of rest days stays the same.
 */
export async function moveSession(raw: { sessionId: string; date: string }): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const { sessionId, date } = input.parse(raw);
  const today = todayIso();
  if (date < today) return { ok: false, message: "Δεν γίνεται μετακίνηση σε μέρα που πέρασε." };

  const mine = and(eq(schema.plannedSession.userId, user.id));
  const [s] = await db.select().from(schema.plannedSession).where(and(mine, eq(schema.plannedSession.id, sessionId)));
  if (!s) return { ok: false, message: "Δεν βρέθηκε η προπόνηση." };
  if (s.date === date) return { ok: true, message: "" };

  const targets = await db.select().from(schema.plannedSession).where(and(mine, eq(schema.plannedSession.date, date)));
  const ids = [s.id, ...targets.map((t) => t.id)];
  const done = await db.select({ id: schema.activity.sessionId }).from(schema.activity)
    .where(inArray(schema.activity.sessionId, ids));
  if (done.some((d) => d.id === s.id)) return { ok: false, message: "Η προπόνηση έχει ήδη γίνει." };
  if (done.length) return { ok: false, message: "Εκείνη τη μέρα υπάρχει ήδη τρέξιμο." };
  if (s.date < today) return { ok: false, message: "Μπορείς να μετακινήσεις μόνο σημερινές ή επόμενες προπονήσεις." };

  await db.update(schema.plannedSession).set({ date }).where(eq(schema.plannedSession.id, s.id));
  for (const t of targets) await db.update(schema.plannedSession).set({ date: s.date }).where(eq(schema.plannedSession.id, t.id));

  await exportUpcomingQuietly(user.id);
  revalidatePath("/calendar");
  revalidatePath("/today");
  return { ok: true, message: targets.length ? "Οι δύο προπονήσεις άλλαξαν μέρα." : "Η προπόνηση μετακινήθηκε." };
}
