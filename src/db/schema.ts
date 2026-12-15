import { boolean, date, index, integer, jsonb, pgTable, real, smallint, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { Goal, SessionPurpose, Step } from "@/lib/coach/types";
import type { ManualStructure } from "@/lib/manual";

// ---------- Auth (Better Auth core tables) ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ---------- Coaching ----------

export const runnerProfile = pgTable("runner_profile", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  goal: text("goal").$type<Goal>().notNull(),
  runDays: jsonb("run_days").$type<number[]>().notNull(),
  restHr: smallint("rest_hr"),
  maxHr: smallint("max_hr"),
  /** Lactate-threshold heart rate, for runners who know it. */
  lthr: smallint("lthr"),
  weightKg: real("weight_kg"),
  heightCm: smallint("height_cm"),
  /** The user's own answer during onboarding. */
  longestRunSec: integer("longest_run_sec").notNull().default(0),
  /** Health screen answered with no red flags. */
  healthScreenOk: boolean("health_screen_ok").notNull().default(false),
  locale: text("locale").notNull().default("el"),
  /** Shows the advanced tools: writing your own workouts with pace, HR and zones. */
  advanced: boolean("advanced").notNull().default(false),
  /** Date of the last plan adaptation; only sessions after it count for the next one. */
  lastAdaptedOn: date("last_adapted_on"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const baseline = pgTable("baseline", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  speedKmh: real("speed_kmh").notNull(),
  hr: smallint("hr"),
  restHr: smallint("rest_hr").notNull(),
  longestRunSec: integer("longest_run_sec").notNull(),
  updated: date("updated").notNull(),
}, (t) => [index("baseline_user_idx").on(t.userId, t.updated)]);

export const plannedSession = pgTable("planned_session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  purpose: text("purpose").$type<SessionPurpose>().notNull(),
  level: smallint("level"),
  title: text("title").notNull(),
  steps: jsonb("steps").$type<Step[]>().notNull(),
  /** Id of the workout on the user's watch platform, once sent. */
  externalId: text("external_id"),
  /** Editor state of a workout the runner wrote themselves (purpose "manual"). */
  structure: jsonb("structure").$type<ManualStructure>(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("planned_session_user_date_idx").on(t.userId, t.date)]);

export const activity = pgTable("activity", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => plannedSession.id, { onDelete: "set null" }),
  date: date("date").notNull(),
  durationSec: integer("duration_sec").notNull(),
  distanceKm: real("distance_km").notNull(),
  avgHr: smallint("avg_hr"),
  runSec: integer("run_sec"),
  feel: smallint("feel"),
  /** manual | intervals | phone | suunto | coros | apple_health | health_connect */
  source: text("source").notNull(),
  /** Name from the watch platform, e.g. "Morning Run". */
  name: text("name"),
  externalId: text("external_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("activity_user_date_idx").on(t.userId, t.date),
  uniqueIndex("activity_source_external_idx").on(t.source, t.externalId),
]);

/** Every plan change, with the reasons shown to the user. */
export const adaptation = pgTable("adaptation", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  on: date("on").notNull(),
  kind: text("kind").$type<"hold" | "stepBack" | "advance">().notNull(),
  fromLevel: smallint("from_level").notNull(),
  toLevel: smallint("to_level").notNull(),
  reasons: jsonb("reasons").$type<string[]>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** A user's connection to Intervals.icu. The API key is stored encrypted (see lib/secret). */
export const intervalsLink = pgTable("intervals_link", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  apiKeyEnc: text("api_key_enc").notNull(),
  /** "0" means "the athlete who owns the API key". */
  athleteId: text("athlete_id").notNull().default("0"),
  athleteName: text("athlete_name"),
  lastSyncAt: timestamp("last_sync_at"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
