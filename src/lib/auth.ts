import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { one, q } from "./db";

export type User = { id: string; email: string; handle: string; display_name: string; bio: string; website: string; role: "user" | "admin"; verified: boolean };
const COOKIE = "ms_session";
const DAYS = 30;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const derive = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(pw, salt)).toString("hex")}`;
}
export async function checkPassword(pw: string, stored: string) {
  const [salt, key] = stored.split(":");
  if (!key) return false; // Google-only account
  return timingSafeEqual(await derive(pw, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
}
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await q("delete from sessions where expires_at < now()");
  await q(`insert into sessions values ($1,$2, now() + interval '${DAYS} days')`, [sha(token), userId]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.SITE_URL?.startsWith("https") ?? false, path: "/", maxAge: DAYS * 86400 });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q("delete from sessions where token_hash=$1", [sha(token)]);
  jar.delete(COOKIE);
}
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const u = await one<User>(
    `select u.id,u.email,u.handle,u.display_name,u.bio,u.website,u.role,u.verified from sessions s join users u on u.id=s.user_id
     where s.token_hash=$1 and s.expires_at > now() and not u.suspended`, [sha(token)]);
  return u ?? null;
});
export async function requireUser(next = "/") {
  return (await currentUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}
export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (u.role !== "admin") redirect("/");
  return u;
}
/** Behind Vercel/Render the first X-Forwarded-For entry is the client. */
export async function clientIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
/** Anonymous per-day-countable visitor id; raw IPs are never stored. */
export async function visitorId() {
  const u = await currentUser();
  return u ? u.id : sha(`${await clientIp()}|${(await headers()).get("user-agent")}`).slice(0, 32);
}
export async function rateLimit(key: string, max: number, seconds: number) {
  const r = await one<{ count: number }>(
    `insert into rate_limits values ($1,1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
       reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
     returning count`, [key, seconds]);
  return r!.count <= max;
}
