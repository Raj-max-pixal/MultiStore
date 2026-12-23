import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { clientIp, rateLimit, startSession } from "@/lib/auth";
import { googleEnabled, localPath, OAUTH_COOKIE, redirectUri, siteUrl } from "@/lib/google";

type Row = { id: string; suspended: boolean; google_sub: string | null };

function go(path: string) {
  const res = NextResponse.redirect(new URL(path, siteUrl()));
  res.cookies.set(OAUTH_COOKIE, "", { path: "/api/auth/google", maxAge: 0 });
  return res;
}

export async function GET(req: NextRequest) {
  const failed = go("/login?error=google");
  const params = req.nextUrl.searchParams;
  let saved: { state?: string; verifier?: string; next?: string };
  try { saved = JSON.parse(req.cookies.get(OAUTH_COOKIE)?.value ?? ""); } catch { return failed; }
  const code = params.get("code");
  if (!googleEnabled() || !code || !saved.state || !saved.verifier || params.get("state") !== saved.state) return failed;
  if (!(await rateLimit(`google:${await clientIp()}`, 30, 900))) return failed;

  // The ID token comes straight from Google over TLS in exchange for our client secret.
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(), grant_type: "authorization_code", code_verifier: saved.verifier }),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!token?.id_token) return failed;
  const c = JSON.parse(Buffer.from(String(token.id_token).split(".")[1], "base64url").toString());
  if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== process.env.GOOGLE_CLIENT_ID
      || c.exp * 1000 < Date.now() || c.email_verified !== true || !c.sub || !c.email) return failed;
  const email = String(c.email).toLowerCase();

  let user = await one<Row>("select id,suspended,google_sub from users where google_sub=$1", [c.sub]);
  if (!user) {
    const existing = await one<Row>("select id,suspended,google_sub from users where email=$1", [email]);
    if (existing) {
      // Email sign-up never proved ownership, so whoever made this account may not own the address.
      // Google has proved it: drop the old password and sessions before linking.
      if (existing.google_sub) return failed;
      await q("update users set google_sub=$2, password_hash='!' where id=$1", [existing.id, c.sub]);
      await q("delete from sessions where user_id=$1", [existing.id]);
      user = existing;
    } else {
      const base = email.split("@")[0].replace(/[^a-z0-9_]/g, "").slice(0, 24).padEnd(3, "_");
      const name = String(c.name || base).trim().slice(0, 60) || base;
      for (let i = 0; i < 5 && !user; i++) {
        const handle = i ? `${base}_${randomBytes(2).toString("hex")}` : base;
        user = await one<Row>(
          "insert into users (email,password_hash,handle,display_name,google_sub) values ($1,'!',$2,$3,$4) on conflict do nothing returning id,suspended,google_sub",
          [email, handle, name, c.sub]);
      }
    }
  }
  if (!user || user.suspended) return failed;
  await startSession(user.id);
  return go(localPath(saved.next));
}
