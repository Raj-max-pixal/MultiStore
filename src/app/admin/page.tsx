import { Glyph } from "@/components/icons";
import Link from "next/link";
import { one, q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { addCategory, moderate, moderateVersion, removeCategory, resolveReport, setUserFlag, toggleFeatured } from "@/app/actions/admin";
import { categories } from "@/lib/queries";
import { Empty, Icon } from "@/components/ui";
export const metadata = { title: "Admin" };

export default async function Admin({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  await requireAdmin();
  const search = String((await searchParams).user ?? "").slice(0, 100);
  const [s, pending, versions, reports, users, approved, cats, logs] = await Promise.all([
    one<any>(`select (select count(*) from users)::int "Users", (select count(distinct owner_id) from products)::int "Publishers", (select count(*) from products)::int "Products",
      (select count(*) from products where status='pending')::int "Pending", (select count(*) from products where status='approved')::int "Approved",
      (select count(*) from products where status='rejected')::int "Rejected", (select count(*) from reports where status='open')::int "Open reports",
      (select count(*) from download_events)::int "Downloads"`),
    q<any>(`select p.id,p.slug,p.name,p.summary,p.icon_id,p.updated_at::text seen,u.handle,
      array(select id::text from product_versions v where v.product_id=p.id and v.status='pending') versions
      from products p join users u on u.id=p.owner_id where p.status='pending' order by p.updated_at limit 50`),
    q<any>(`select v.id,v.version,v.external_url,p.name,p.slug,up.filename from product_versions v join products p on p.id=v.product_id left join uploads up on up.id=v.upload_id
      where v.status='pending' and p.status='approved' order by v.created_at limit 50`),
    q<any>("select r.id,r.reason,r.details,p.name,p.slug,p.id pid,u.handle from reports r join products p on p.id=r.product_id join users u on u.id=r.user_id where r.status='open' order by r.created_at limit 50"),
    q<any>(`select id,handle,email,role,verified,suspended from users where $1='' or handle ilike '%'||$1||'%' or email ilike '%'||$1||'%' order by created_at desc limit 30`, [search]),
    q<any>("select id,slug,name,featured from products where status='approved' order by featured desc, created_at desc limit 30"),
    categories(),
    q<any>("select l.id,l.action,l.target,u.handle, to_char(l.created_at,'DD Mon HH24:MI') date from moderation_logs l left join users u on u.id=l.admin_id order by l.id desc limit 20"),
  ]);
  const hid = (n: string, v: string) => <input type="hidden" name={n} value={v} />;
  const h2 = "mb-3 mt-8 text-2xl";
  return (<>
    <h1 className="mb-4 text-3xl">Admin</h1>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Object.entries(s).map(([k, v]) => <div key={k} className="panel"><p className="text-sm text-mute">{k}</p><p className="font-display text-3xl">{v as number}</p></div>)}</div>

    <h2 className={h2}>Pending submissions</h2>
    {!pending.length && <Empty>Queue is clear.</Empty>}
    {pending.map((p) => <div key={p.id} className="panel mb-3">
      <div className="flex gap-3"><Icon id={p.icon_id} name={p.name} className="size-12" /><div className="min-w-0"><Link href={`/p/${p.slug}`} className="font-semibold text-brand">{p.name} — inspect</Link><p className="text-sm text-mute">@{p.handle} · {p.summary}</p></div></div>
      <form action={moderate} className="mt-3 flex flex-wrap gap-2">{hid("id", p.id)}{hid("seen", p.seen)}{p.versions.map((v: string) => <input key={v} type="hidden" name="version" value={v} />)}
        <input name="note" aria-label="Note to publisher" placeholder="Note to publisher (optional)" maxLength={500} className="input flex-1 basis-60" />
        <button name="decision" value="approved" className="btn">Approve</button><button name="decision" value="rejected" className="btn-ghost">Reject</button></form></div>)}

    {versions.length > 0 && <><h2 className={h2}>Version updates</h2>{versions.map((v) => <form key={v.id} action={moderateVersion} className="panel mb-3 flex flex-wrap items-center gap-2">{hid("id", v.id)}
      <p className="min-w-0 flex-1 break-all"><Link href={`/p/${v.slug}`} className="text-brand">{v.name}</Link> {v.version} · <a href={`/api/files/${v.id}`} className="underline">{v.filename ?? v.external_url}</a></p>
      <button name="decision" value="approved" className="btn">Approve</button><button name="decision" value="rejected" className="btn-ghost">Reject</button></form>)}</>}

    <h2 className={h2}>Reports</h2>
    {!reports.length && <Empty>No open reports.</Empty>}
    {reports.map((r) => <div key={r.id} className="panel mb-3"><p><b>{r.reason}</b> · <Link href={`/p/${r.slug}`} className="text-brand">{r.name}</Link> · by @{r.handle}</p><p className="break-words text-sm text-mute">{r.details}</p>
      <div className="mt-2 flex gap-2"><form action={moderate}>{hid("id", r.pid)}{hid("decision", "rejected")}{hid("note", `Removed: ${r.reason}`)}<button className="btn-ghost">Remove product</button></form>
        <form action={resolveReport}>{hid("id", r.id)}<button className="btn-ghost">Mark resolved</button></form></div></div>)}

    <h2 className={h2}>Users and publishers</h2>
    <form className="mb-3 flex gap-2"><input name="user" defaultValue={search} placeholder="Find by username or email" className="input" /><button className="btn-ghost">Find</button></form>
    <div className="panel">{users.map((u) => <div key={u.id} className="flex flex-wrap items-center gap-2 border-b border-line py-2 last:border-0">
      <p className="min-w-0 flex-1 break-all">@{u.handle} <span className="text-sm text-mute">{u.email}</span> {u.role === "admin" && <span className="chip">admin</span>}</p>
      {u.role !== "admin" && (["verified", "suspended"] as const).map((flag) => <form key={flag} action={setUserFlag}>{hid("id", u.id)}{hid("flag", flag)}<button className="btn-ghost">{flag === "verified" ? (u.verified ? "Unverify" : "Verify") : (u.suspended ? "Unsuspend" : "Suspend")}</button></form>)}</div>)}</div>

    <h2 className={h2}>Featured products</h2>
    <div className="panel">{!approved.length && <p className="text-mute">No approved products yet.</p>}{approved.map((p) => <form key={p.id} action={toggleFeatured} className="flex items-center justify-between gap-2 py-1">{hid("id", p.id)}<Link href={`/p/${p.slug}`}>{p.name}</Link><button className="btn-ghost"><Glyph name="star" filled={p.featured} /> {p.featured ? "Featured" : "Feature"}</button></form>)}</div>

    <h2 className={h2}>Categories</h2>
    <div className="panel"><div className="flex flex-wrap gap-2">{cats.map((c) => <form key={c.slug} action={removeCategory} className="chip gap-1">{hid("slug", c.slug)}<Glyph name={c.slug} /> {c.name}<button aria-label={`Remove ${c.name}`} title="Only empty categories can be removed"><Glyph name="close" /></button></form>)}</div>
      <form action={addCategory} className="mt-3 flex gap-2"><input name="name" required aria-label="Category name" placeholder="New category" maxLength={30} className="input" /><button className="btn">Add</button></form></div>

    <h2 className={h2}>Moderation log</h2>
    <div className="panel text-sm">{logs.map((l) => <p key={l.id}>{l.date} · @{l.handle} · {l.action} · {l.target}</p>)}</div>
  </>);
}
