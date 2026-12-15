import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";

const https = (host?: string) => (host ? `https://${host}` : undefined);
// Accept BETTER_AUTH_URL with or without "https://" (e.g. "anasa.vercel.app").
const authUrl = (u = process.env.BETTER_AUTH_URL?.trim()) =>
  u ? (/^https?:\/\//.test(u) ? u.replace(/\/$/, "") : https(u)) : undefined;

// On Vercel previews the site lives on its own URL, so auth must use and trust that URL too.
const baseURL = process.env.VERCEL_ENV === "preview"
  ? https(process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL)
  : authUrl() ?? https(process.env.VERCEL_PROJECT_PRODUCTION_URL);

const trustedOrigins = [
  authUrl(),
  https(process.env.VERCEL_URL),
  https(process.env.VERCEL_BRANCH_URL),
  https(process.env.VERCEL_PROJECT_PRODUCTION_URL),
].filter((o): o is string => Boolean(o));

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: { enabled: true },
  socialProviders: process.env.GOOGLE_CLIENT_ID
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "" } }
    : {},
  plugins: [nextCookies()],
});
