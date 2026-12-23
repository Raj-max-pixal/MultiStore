import Link from "next/link";
import { register } from "@/app/actions/auth";
import { ActionForm } from "@/components/forms";
import { GoogleButton } from "@/components/google-button";
import { googleEnabled } from "@/lib/google";
export const metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = String(sp.next ?? "/");
  return (<div className="panel mx-auto max-w-sm"><h1 className="mb-4 text-3xl">Create account</h1>
    {googleEnabled() && <GoogleButton next={next} />}
    <ActionForm action={register} submit="Create account">
      <input type="hidden" name="next" value={next} />
      <label className="label">Your name<input name="display_name" required maxLength={60} autoComplete="name" className="input mt-1" /></label>
      <label className="label">Username<input name="handle" required pattern="[a-z0-9_]{3,30}" title="3-30 lowercase letters, numbers or _" autoCapitalize="none" autoComplete="username" className="input mt-1" /></label>
      <label className="label">Email<input name="email" type="email" required autoComplete="email" className="input mt-1" /></label>
      <label className="label">Password<input name="password" type="password" required minLength={8} autoComplete="new-password" className="input mt-1" /></label>
    </ActionForm>
    <p className="mt-4 text-sm text-mute">Have an account? <Link className="text-brand" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p></div>);
}
