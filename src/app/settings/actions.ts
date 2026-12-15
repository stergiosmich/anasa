"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { intervalsClient } from "@/lib/intervals/api";
import { syncUser } from "@/lib/intervals/sync";
import { encrypt } from "@/lib/secret";
import { requireUser } from "@/lib/session";

const connectSchema = z.object({
  apiKey: z.string().trim().min(10, "Το API key φαίνεται λάθος."),
  athleteId: z.string().trim().regex(/^(i?\d+)?$/, "Το Athlete ID είναι της μορφής i12345.").optional(),
});

export type Result = { ok: boolean; message: string };

/** Checks the key against Intervals.icu before saving it, then runs a first sync. */
export async function connectIntervals(input: { apiKey: string; athleteId?: string }): Promise<Result> {
  const user = await requireUser();
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]!.message };
  const athleteId = parsed.data.athleteId || "0";
  let name: string | null = null;
  try {
    const me = await intervalsClient(parsed.data.apiKey, athleteId).athlete();
    name = me.name ?? me.id;
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Αποτυχία σύνδεσης." };
  }
  const values = { apiKeyEnc: encrypt(parsed.data.apiKey), athleteId, athleteName: name, lastError: null };
  await db.insert(schema.intervalsLink).values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.intervalsLink.userId, set: values });
  const first = await syncUser(user.id);
  revalidatePath("/settings");
  revalidatePath("/today");
  return { ok: true, message: `Συνδέθηκες ως ${name}. ${first.message}` };
}

export async function syncNow(): Promise<Result> {
  const user = await requireUser();
  const r = await syncUser(user.id);
  revalidatePath("/settings");
  revalidatePath("/today");
  return r;
}

export async function setAdvanced(on: boolean): Promise<Result> {
  const user = await requireUser();
  await db.update(schema.runnerProfile).set({ advanced: on }).where(eq(schema.runnerProfile.userId, user.id));
  revalidatePath("/", "layout");
  return { ok: true, message: on ? "Ενεργοποιήθηκαν οι προχωρημένες λειτουργίες." : "Απενεργοποιήθηκαν." };
}

export async function disconnectIntervals(): Promise<Result> {
  const user = await requireUser();
  await db.delete(schema.intervalsLink).where(eq(schema.intervalsLink.userId, user.id));
  revalidatePath("/settings");
  return { ok: true, message: "Αποσυνδέθηκες. Οι προπονήσεις που ήδη στάλθηκαν μένουν στο Intervals.icu." };
}
