import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { googleEnabled, localPath, OAUTH_COOKIE, redirectUri, siteUrl } from "@/lib/google";

/** Send the visitor to Google. State and PKCE verifier stay in a short-lived httpOnly cookie. */
export async function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login", siteUrl()));
  const state = randomBytes(24).toString("base64url"), verifier = randomBytes(48).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(), response_type: "code", scope: "openid email profile",
    state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, next: localPath(new URL(req.url).searchParams.get("next")) }),
    { httpOnly: true, sameSite: "lax", secure: siteUrl().startsWith("https"), path: "/api/auth/google", maxAge: 600 });
  return res;
}
