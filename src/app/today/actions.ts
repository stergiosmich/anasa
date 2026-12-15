"use server";

import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import {
  addDays, buildBaseline, buildPlan, collectOutcomes, decide, replan, startLevel,
  type Activity, type Baseline, type PlannedSession, type Profile,
} from "@/lib/coach";
import { requireUser } from "@/lib/session";
import { todayIso } from "@/lib/today";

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
  revalidatePath("/today");
  return { ok: true, message };
}

async function loadProfile(userId: string) {
  const [p] = await db.select().from(schema.runnerProfile).where(eq(schema.runnerProfile.userId, userId));
  if (!p) throw new Error("No profile");
  const profile: Profile = { goal: p.goal, runDays: p.runDays, restHr: p.restHr, maxHr: p.maxHr };
  return { row: p, profile };
}

const toActivity = (a: typeof schema.activity.$inferSelect): Activity => ({
  sessionId: a.sessionId, date: a.date, durationSec: a.durationSec, distanceKm: a.distanceKm,
  avgHr: a.avgHr, runSec: a.runSec, feel: a.feel as Activity["feel"],
});

const toSession = (s: typeof schema.plannedSession.$inferSelect): PlannedSession => ({
  id: s.id, date: s.date, purpose: s.purpose, level: s.level, title: s.title, steps: s.steps,
});

/** After the test: baseline from the discovery runs, then the real plan from tomorrow. */
async function startPlan(userId: string): Promise<string> {
  const { row, profile } = await loadProfile(userId);
  const sessions = await db.select().from(schema.plannedSession).where(eq(schema.plannedSession.userId, userId));
  const ids = sessions.filter((s) => s.purpose !== "plan").map((s) => s.id);
  const acts = ids.length
    ? (await db.select().from(schema.activity).where(inArray(schema.activity.sessionId, ids))).map(toActivity)
    : [];
  const testIds = new Set(sessions.filter((s) => s.purpose === "test").map((s) => s.id));
  const test = acts.find((a) => a.sessionId && testIds.has(a.sessionId)) ?? null;
  const longest = Math.max(row.longestRunSec, test?.runSec ?? 0);
  const today = todayIso();
  const baseline = buildBaseline(acts.filter((a) => a !== test), test, profile, longest, today);

  await db.insert(schema.baseline).values({ id: crypto.randomUUID(), userId, ...baseline });
  const plan = buildPlan(addDays(today, 1), startLevel(longest), profile, () => crypto.randomUUID());
  await db.delete(schema.plannedSession)
    .where(and(eq(schema.plannedSession.userId, userId), gt(schema.plannedSession.date, today)));
  await db.insert(schema.plannedSession).values(plan.map((s) => ({ ...s, userId })));
  await db.update(schema.runnerProfile).set({ lastAdaptedOn: today }).where(eq(schema.runnerProfile.userId, userId));
  return `Το πρόγραμμά σου είναι έτοιμο: ${plan.length} προπονήσεις μέχρι τον στόχο.`;
}

/** After a plan session: check the adaptation rules and rebuild the future if needed. */
async function maybeAdapt(userId: string): Promise<string> {
  const { row, profile } = await loadProfile(userId);
  const [b] = await db.select().from(schema.baseline).where(eq(schema.baseline.userId, userId))
    .orderBy(desc(schema.baseline.updated)).limit(1);
  if (!b) return "Καταγράφηκε. Μπράβο!";
  const baseline: Baseline = { speedKmh: b.speedKmh, hr: b.hr, restHr: b.restHr, longestRunSec: b.longestRunSec, updated: b.updated };

  const sessions = (await db.select().from(schema.plannedSession).where(eq(schema.plannedSession.userId, userId))
    .orderBy(asc(schema.plannedSession.date))).map(toSession);
  const acts = (await db.select().from(schema.activity).where(eq(schema.activity.userId, userId))).map(toActivity);
  const today = todayIso();
  const decision = decide(collectOutcomes(sessions, acts, baseline, row.lastAdaptedOn, today));
  const change = replan(sessions, decision, profile, today, () => crypto.randomUUID());
  if (!change || decision.kind === "none") return "Καταγράφηκε. Μπράβο!";

  if (change.remove.length) await db.delete(schema.plannedSession).where(inArray(schema.plannedSession.id, change.remove));
  if (change.add.length) await db.insert(schema.plannedSession).values(change.add.map((s) => ({ ...s, userId })));
  await db.insert(schema.adaptation).values({
    id: crypto.randomUUID(), userId, on: today, kind: decision.kind,
    fromLevel: change.fromLevel, toLevel: change.toLevel, reasons: decision.reasons,
  });
  await db.update(schema.runnerProfile).set({ lastAdaptedOn: today }).where(eq(schema.runnerProfile.userId, userId));
  return decision.kind === "advance"
    ? "Πας πολύ καλά, προχωράμε ένα βήμα πιο γρήγορα."
    : "Προσαρμόσαμε το πρόγραμμα για να το πάρεις πιο ήπια. Δες γιατί στο ιστορικό.";
}
