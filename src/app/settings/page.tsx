import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { changePassword, logout, updateProfile } from "@/app/actions/auth";
import { ActionForm } from "@/components/forms";
export const metadata = { title: "Profile and settings" };
export default async function Settings() {
  const me = await requireUser("/settings");
  const hasPassword = !!(await one("select 1 from users where id=$1 and password_hash<>'!'", [me.id]));
  return (<div className="mx-auto max-w-xl space-y-6">
    <h1 className="text-3xl">{me.display_name}</h1>
    <nav className="flex flex-wrap gap-2"><Link className="btn-ghost" href={`/u/${me.handle}`}>Public profile</Link><Link className="btn-ghost" href="/dashboard">My products</Link><Link className="btn-ghost" href="/library">Library</Link><Link className="btn-ghost" href="/notifications">Notifications</Link>{me.role === "admin" && <Link className="btn-ghost" href="/admin">Admin</Link>}</nav>
    <section className="panel"><h2 className="mb-3 text-xl">Publisher profile</h2><ActionForm action={updateProfile} submit="Save profile">
      <label className="label">Display name<input name="display_name" defaultValue={me.display_name} maxLength={60} required className="input mt-1" /></label>
      <label className="label">Bio<textarea name="bio" defaultValue={me.bio} maxLength={500} rows={3} className="input mt-1" /></label>
      <label className="label">Website<input name="website" type="url" defaultValue={me.website} placeholder="https://" className="input mt-1" /></label></ActionForm></section>
    {hasPassword && <section className="panel"><h2 className="mb-3 text-xl">Password</h2><ActionForm action={changePassword} submit="Change password">
      <label className="label">Current password<input name="password" type="password" autoComplete="current-password" required className="input mt-1" /></label>
      <label className="label">New password<input name="new_password" type="password" autoComplete="new-password" required minLength={8} className="input mt-1" /></label></ActionForm></section>}
    <form action={logout}><button className="btn-ghost">Sign out ({me.email})</button></form>
  </div>);
}
