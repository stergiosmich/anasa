"use server";

import { and, eq, gte, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { exportUpcomingQuietly } from "@/lib/intervals/sync";
import { db, schema } from "@/db";
import { addDays, discoverySessions, type Profile } from "@/lib/coach";
import { healthScreenOk, onboardingSchema, type OnboardingInput } from "@/lib/onboarding";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";

export type OnboardingResult = { ok: false; error: string } | { ok: false; needsDoctor: true };

export async function completeOnboarding(input: OnboardingInput): Promise<OnboardingResult> {
  const user = await requireUser();
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Κάτι δεν πήγε καλά" };
  const data = parsed.data;
  const cleared = healthScreenOk(data);

  const row = {
    goal: data.goal, runDays: data.runDays, restHr: data.restHr, longestRunSec: data.longestRunSec,
    healthScreenOk: cleared,
  };
  await db.insert(schema.runnerProfile).values({ userId: user.id, ...row })
    .onConflictDoUpdate({ target: schema.runnerProfile.userId, set: row });

  if (!cleared) return { ok: false, needsDoctor: true };

  // Fresh start: replace any upcoming sessions with the discovery period, starting tomorrow.
  const today = todayIso();
  const start = addDays(today, 1);
  await db.delete(schema.plannedSession)
    .where(and(eq(schema.plannedSession.userId, user.id), gte(schema.plannedSession.date, start),
      ne(schema.plannedSession.purpose, "manual")));
  const profile: Profile = { goal: data.goal, runDays: data.runDays, restHr: data.restHr, maxHr: null };
  const sessions = discoverySessions(start, profile, () => crypto.randomUUID());
  await db.insert(schema.plannedSession).values(sessions.map((s) => ({ ...s, userId: user.id })));
  await exportUpcomingQuietly(user.id);

  redirect("/today");
}

