import { linkedUserIds, syncUser } from "@/lib/intervals/sync";

// Daily job (see vercel.json): new runs in, the next two weeks of workouts out, for every
// connected user. Vercel sends CRON_SECRET as a bearer token.
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const ids = await linkedUserIds();
  let ok = 0;
  for (const id of ids) {
    const r = await syncUser(id);
    if (r.ok) ok++;
  }
  return Response.json({ users: ids.length, ok });
}
