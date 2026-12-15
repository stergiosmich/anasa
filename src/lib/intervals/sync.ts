import "server-only";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays } from "@/lib/coach";
import { maybeAdapt, startPlan, toSession } from "@/lib/coach-store";
import { decrypt } from "@/lib/secret";
import { todayIso } from "@/lib/today";
import { intervalsClient, type IcuActivity, type IntervalsClient } from "./api";
import { EXTERNAL_PREFIX, toEvent } from "./workout";

/** How far ahead workouts are kept on the watch. */
export const EXPORT_DAYS = 14;
/** How far back a sync looks for new activities. */
export const IMPORT_DAYS = 14;

async function linkFor(userId: string): Promise<IntervalsClient | null> {
  const [link] = await db.select().from(schema.intervalsLink).where(eq(schema.intervalsLink.userId, userId));
  return link ? intervalsClient(decrypt(link.apiKeyEnc), link.athleteId) : null;
}

const isRun = (a: IcuActivity) => /run/i.test(a.type ?? "");

/**
 * Pulls recent runs from Intervals.icu (which gets them from the watch) and links each one to
 * the planned session of the same day. Then lets the coach react, as with a manual log.
 */
export async function importActivities(userId: string, client: IntervalsClient): Promise<{ imported: number; message: string | null }> {
  const today = todayIso();
  const list = (await client.activities(addDays(today, -IMPORT_DAYS), today))
    .filter((a) => isRun(a) && a.start_date_local && (a.distance || a.moving_time));
  if (!list.length) return { imported: 0, message: null };

  const ids = list.map((a) => `icu:${a.id}`);
  const known = new Set((await db.select({ id: schema.activity.externalId }).from(schema.activity)
    .where(and(eq(schema.activity.source, "intervals"), inArray(schema.activity.externalId, ids)))).map((r) => r.id));

  const sessions = await db.select().from(schema.plannedSession)
    .where(and(eq(schema.plannedSession.userId, userId), gte(schema.plannedSession.date, addDays(today, -IMPORT_DAYS)),
      lte(schema.plannedSession.date, today)))
    .orderBy(asc(schema.plannedSession.date));
  const taken = new Set((await db.select({ id: schema.activity.sessionId }).from(schema.activity)
    .where(eq(schema.activity.userId, userId))).map((r) => r.id));

  let imported = 0;
  let sawTest = false;
  let sawPlan = false;
  for (const a of list.sort((x, y) => x.start_date_local!.localeCompare(y.start_date_local!))) {
    const externalId = `icu:${a.id}`;
    if (known.has(externalId)) continue;
    const date = a.start_date_local!.slice(0, 10);
    const free = sessions.filter((s) => s.date === date && !taken.has(s.id));
    const session = free.find((s) => s.purpose !== "manual") ?? free[0];
    if (session) taken.add(session.id);
    await db.insert(schema.activity).values({
      id: crypto.randomUUID(), userId, sessionId: session?.id ?? null, date,
      durationSec: Math.round(a.moving_time ?? a.elapsed_time ?? 0),
      distanceKm: Math.round(((a.distance ?? 0) / 1000) * 100) / 100,
      avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
      runSec: null,
      feel: a.feel && a.feel >= 1 && a.feel <= 5 ? Math.round(a.feel) : null,
      source: "intervals", externalId, name: a.name ?? null,
    }).onConflictDoNothing();
    imported++;
    if (session?.purpose === "test") sawTest = true;
    if (session?.purpose === "plan") sawPlan = true;
  }

  let message: string | null = null;
  try {
    if (sawTest) message = await startPlan(userId);
    else if (sawPlan) message = await maybeAdapt(userId);
  } catch (e) {
    console.error("coach after import", e);
  }
  return { imported, message };
}

/**
 * Keeps the next two weeks of sessions on Intervals.icu, and from there on the watch.
 * Our own workouts that no longer exist (after a plan change) are removed.
 */
export async function exportUpcoming(userId: string, client: IntervalsClient): Promise<number> {
  const today = todayIso();
  const until = addDays(today, EXPORT_DAYS);
  const rows = await db.select().from(schema.plannedSession)
    .where(and(eq(schema.plannedSession.userId, userId), gte(schema.plannedSession.date, today),
      lte(schema.plannedSession.date, until)))
    .orderBy(asc(schema.plannedSession.date));
  const done = new Set((await db.select({ id: schema.activity.sessionId }).from(schema.activity)
    .where(and(eq(schema.activity.userId, userId), gte(schema.activity.date, today)))).map((r) => r.id));
  const sessions = rows.filter((s) => !done.has(s.id)).map(toSession);

  const saved = sessions.length ? await client.upsertEvents(sessions.map(toEvent)) : [];
  const byExternal = new Map(saved.map((e) => [e.external_id, e.id]));
  for (const s of sessions) {
    const id = byExternal.get(EXTERNAL_PREFIX + s.id);
    if (id != null) await db.update(schema.plannedSession).set({ externalId: String(id) }).where(eq(schema.plannedSession.id, s.id));
  }

  const keep = new Set(sessions.map((s) => EXTERNAL_PREFIX + s.id));
  const existing = await client.events(today, until);
  for (const e of existing) {
    if (e.external_id?.startsWith(EXTERNAL_PREFIX) && !keep.has(e.external_id)) await client.deleteEvent(e.id);
  }
  return sessions.length;
}

async function record(userId: string, error: string | null) {
  await db.update(schema.intervalsLink).set({ lastSyncAt: new Date(), lastError: error })
    .where(eq(schema.intervalsLink.userId, userId));
}

/** Import, then export. Returns a short message for the user. */
export async function syncUser(userId: string): Promise<{ ok: boolean; message: string }> {
  const client = await linkFor(userId);
  if (!client) return { ok: false, message: "Δεν έχεις συνδέσει το Intervals.icu." };
  try {
    const { imported, message } = await importActivities(userId, client);
    const sent = await exportUpcoming(userId, client);
    await record(userId, null);
    const parts = [
      imported ? `Ήρθαν ${imported} ${imported === 1 ? "νέο τρέξιμο" : "νέα τρεξίματα"}.` : "Δεν υπάρχουν νέα τρεξίματα.",
      `Στάλθηκαν ${sent} προπονήσεις στο ρολόι.`,
      message,
    ];
    return { ok: true, message: parts.filter(Boolean).join(" ") };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Άγνωστο σφάλμα";
    await record(userId, msg);
    return { ok: false, message: msg };
  }
}

/** After the plan changes: push it to the watch if connected, without failing the caller. */
export async function exportUpcomingQuietly(userId: string): Promise<void> {
  try {
    const client = await linkFor(userId);
    if (client) await exportUpcoming(userId, client);
  } catch (e) {
    await record(userId, e instanceof Error ? e.message : "Άγνωστο σφάλμα").catch(() => {});
  }
}

/** Every connected user, for the daily job. */
export async function linkedUserIds(): Promise<string[]> {
  return (await db.select({ id: schema.intervalsLink.userId }).from(schema.intervalsLink)).map((r) => r.id);
}
