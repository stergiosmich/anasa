import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Third-party API keys are stored encrypted (AES-256-GCM) with a key derived from the auth secret,
// so a database dump alone does not expose them.
const key = () => createHash("sha256").update(`anasa:${process.env.BETTER_AUTH_SECRET ?? "dev-only-secret"}`).digest();

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(token: string): string {
  const [iv, tag, data] = token.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !data) throw new Error("Bad secret format");
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
