import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { encodeWorkoutFit } from "@/lib/fit";

/** The session as a .fit workout file, for loading onto a watch by hand. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const [s] = await db.select().from(schema.plannedSession)
    .where(and(eq(schema.plannedSession.id, id), eq(schema.plannedSession.userId, session.user.id)));
  if (!s) return new Response("Not found", { status: 404 });
  const bytes = encodeWorkoutFit(s.title, s.steps);
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.ant.fit",
      "Content-Disposition": `attachment; filename="anasa-${s.date}.fit"`,
    },
  });
}
