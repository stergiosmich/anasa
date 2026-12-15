import { createAuthClient } from "better-auth/react";

// Always talk to the site the page is served from. This also keeps the
// client from reading BETTER_AUTH_URL during the build, where a value
// without "https://" makes the build fail.
export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
});
