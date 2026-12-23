export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const siteUrl = () => process.env.SITE_URL || "http://localhost:3000";
export const redirectUri = () => new URL("/api/auth/google/callback", siteUrl()).toString();
export const OAUTH_COOKIE = "ms_oauth";
/** Only paths on this site. */
export const localPath = (s: unknown) => (typeof s === "string" && /^\/(?![/\\])[^\\\s]*$/.test(s) ? s : "/");
