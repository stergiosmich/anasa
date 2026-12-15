import { sql } from "drizzle-orm";
import { db } from "@/db";

// Setup check: which settings exist (never their values) and whether the database answers.
export async function GET() {
  const env = Object.fromEntries(
    ["DATABASE_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "CRON_SECRET", "VERCEL_ENV"].map((k) => [k, Boolean(process.env[k])]),
  );
  let database: string;
  try {
    const r = await db.execute(sql`select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name in ('user','session','account','verification','runner_profile','planned_session','activity','intervals_link')`);
    database = `ok, ${(r.rows[0] as { n: number }).n}/8 tables`;
  } catch (e) {
    database = `error: ${(e as Error).message.slice(0, 200)}`;
  }
  return Response.json({ env, database });
}
