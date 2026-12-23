import Link from "next/link";
import { login } from "@/app/actions/auth";
import { ActionForm } from "@/components/forms";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = String(sp.next ?? "/");
  return (<div className="panel mx-auto max-w-sm"><h1 className="mb-4 text-3xl">Sign in</h1>
    {sp.error === "google" && <p role="alert" className="mb-3 text-sm font-medium text-red-600">Google sign-in didn&apos;t complete. Try again.</p>}
    {googleEnabled() && <GoogleButton next={next} />}
    <ActionForm action={login} submit="Sign in">
      <input type="hidden" name="next" value={next} />

      <label className="label">Email<input name="email" type="email" required autoComplete="email" className="input mt-1" /></label>
      <label className="label">Password<input name="password" type="password" required minLength={8} autoComplete="current-password" className="input mt-1" /></label>
    </ActionForm>
    <p className="mt-4 text-sm text-mute">New here? <Link className="text-brand" href={`/register?next=${encodeURIComponent(next)}`}>Create a free account</Link></p></div>);
}
