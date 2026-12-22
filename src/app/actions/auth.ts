"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { one, q } from "@/lib/db";
import { checkPassword, clientIp, endSession, hashPassword, rateLimit, requireUser, startSession, sha } from "@/lib/auth";
import { safeUrl } from "@/lib/validate";

export type State = { error?: string; ok?: string };
const local = (s: unknown) => (typeof s === "string" && /^\/(?![/\\])[^\\\s]*$/.test(s) ? s : "/");

export async function register(_: State, f: FormData): Promise<State> {
  if (!(await rateLimit(`reg:${await clientIp()}`, 5, 3600))) return { error: "Too many sign-ups from this network. Try again later." };
  const p = z.object({
    email: z.email("Enter a valid email").max(200),
    password: z.string().min(8, "Password needs at least 8 characters").max(200),
    handle: z.string().regex(/^[a-z0-9_]{3,30}$/, "Username: 3-30 lowercase letters, numbers or _"),
    display_name: z.string().trim().min(1, "Enter your name").max(60),
  }).safeParse({ email: String(f.get("email")).trim().toLowerCase(), password: f.get("password"), handle: String(f.get("handle")).trim().toLowerCase(), display_name: f.get("display_name") });
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  const u = await one<{ id: string }>(
    "insert into users (email,password_hash,handle,display_name) values ($1,$2,$3,$4) on conflict do nothing returning id",
    [d.email, await hashPassword(d.password), d.handle, d.display_name]);
  if (!u) return { error: "That email or username is already taken." };
  await startSession(u.id);
  redirect(local(f.get("next")));
}
export async function login(_: State, f: FormData): Promise<State> {
  const email = String(f.get("email")).trim().toLowerCase();
  const okIp = await rateLimit(`login:${await clientIp()}`, 30, 900);
  const okAccount = await rateLimit(`login:${sha(email)}`, 10, 900);
  if (!okIp || !okAccount) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const u = await one<{ id: string; password_hash: string; suspended: boolean }>("select id,password_hash,suspended from users where email=$1", [email]);
  if (!u || !(await checkPassword(String(f.get("password")).slice(0, 200), u.password_hash))) return { error: "Wrong email or password." };
  if (u.suspended) return { error: "This account is suspended." };
  await startSession(u.id);
  redirect(local(f.get("next")));
}
export async function logout() {
  await endSession();
  redirect("/");
}
export async function updateProfile(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/settings");
  const name = String(f.get("display_name")).trim(), bio = String(f.get("bio")).trim(), website = String(f.get("website")).trim();
  if (!name || name.length > 60) return { error: "Name must be 1-60 characters." };
  if (bio.length > 500) return { error: "Bio is limited to 500 characters." };
  if (website && !safeUrl(website)) return { error: "Website must start with https://" };
  await q("update users set display_name=$2,bio=$3,website=$4 where id=$1", [me.id, name, bio, website]);
  return { ok: "Profile saved." };
}
export async function changePassword(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/settings");
  if (!(await rateLimit(`pw:${me.id}`, 5, 900))) return { error: "Too many attempts. Try later." };
  const next = String(f.get("new_password"));
  if (next.length < 8 || next.length > 200) return { error: "New password needs at least 8 characters." };
  const u = await one<{ password_hash: string }>("select password_hash from users where id=$1", [me.id]);
  if (!(await checkPassword(String(f.get("password")).slice(0, 200), u!.password_hash))) return { error: "Current password is wrong." };
  await q("update users set password_hash=$2 where id=$1", [me.id, await hashPassword(next)]);
  await q("delete from sessions where user_id=$1", [me.id]);
  await startSession(me.id);
  return { ok: "Password changed. Other devices were signed out." };
}
