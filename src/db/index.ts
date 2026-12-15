import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// The connection is only opened on the first query, so a missing URL fails then, not at build time.
const url = process.env.DATABASE_URL ?? "postgresql://unset:unset@localhost/unset";

export const db = drizzle(neon(url), { schema });
export { schema };
