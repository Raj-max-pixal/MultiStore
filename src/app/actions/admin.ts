"use server";
import { revalidatePath } from "next/cache";
import { one, q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { notify, notifyFollowers } from "@/lib/notify";

async function log(admin: string, action: string, target: string, note = "") {
  await q("insert into moderation_logs (admin_id,action,target,note) values ($1,$2,$3,$4)", [admin, action, target, note]);
  revalidatePath("/", "layout");
}
type P = { id: string; slug: string; name: string; owner_id: string; publisher: string; status: string };
const product = (id: string) => one<P>(
  "select p.id,p.slug,p.name,p.owner_id,p.status,u.display_name publisher from products p join users u on u.id=p.owner_id where p.id::text=$1", [id]);

export async function moderate(f: FormData) {
  const me = await requireAdmin();
  const p = await product(String(f.get("id")));
  const decision = String(f.get("decision")), note = String(f.get("note") ?? "").trim().slice(0, 500);
  if (!p || !["approved","rejected"].includes(decision)) return;
  // The reviewer approves what they saw: skip if the owner changed the listing since the page loaded.
  const changed = await one(
    `update products set status=$2, moderation_note=$3 where id=$1 and ($4 = '' or updated_at::text = $4) returning 1`,
    [p.id, decision, note, String(f.get("seen") ?? "")]);
  if (!changed) return revalidatePath("/admin");
  const seen = f.getAll("version").map(String);
  await q("update product_versions set status=$3 where product_id=$1 and id::text = any($2) and status='pending'", [p.id, seen, decision]);
  await notify(p.owner_id, `${p.name} was ${decision}${note ? `: ${note}` : ""}`, `/p/${p.slug}`);
  if (decision === "approved") await notifyFollowers(p.owner_id, `New from ${p.publisher}: ${p.name}`, `/p/${p.slug}`, p.id);
  await log(me.id, decision, p.name, note);
}
export async function moderateVersion(f: FormData) {
  const me = await requireAdmin();
  const decision = String(f.get("decision"));
  if (!["approved","rejected"].includes(decision)) return;
  const v = await one<{ product_id: string; version: string }>(
    "update product_versions set status=$2 where id::text=$1 and status='pending' returning product_id,version", [String(f.get("id")), decision]);
  if (!v) return;
  const p = (await product(v.product_id))!;
  await notify(p.owner_id, `${p.name} ${v.version} was ${decision}`, `/p/${p.slug}`);
  if (decision === "approved" && p.status === "approved") await notifyFollowers(p.owner_id, `${p.name} updated to ${v.version}`, `/p/${p.slug}`, p.id);
  await log(me.id, `version ${decision}`, `${p.name} ${v.version}`);
}
export async function toggleFeatured(f: FormData) {
  const me = await requireAdmin();
  const p = await one<{ name: string; featured: boolean }>("update products set featured = not featured where id::text=$1 returning name,featured", [String(f.get("id"))]);
  if (p) await log(me.id, p.featured ? "featured" : "unfeatured", p.name);
}
export async function setUserFlag(f: FormData) {
  const me = await requireAdmin();
  const id = String(f.get("id")), flag = String(f.get("flag"));
  if ((flag !== "suspended" && flag !== "verified") || id === me.id) return;
  const u = await one<{ handle: string; on: boolean }>(`update users set ${flag} = not ${flag} where id::text=$1 and role<>'admin' returning handle, ${flag} "on"`, [id]);
  if (!u) return;
  if (flag === "suspended" && u.on) await q("delete from sessions where user_id::text=$1", [id]);
  await log(me.id, `${flag}=${u.on}`, `@${u.handle}`);
}
export async function resolveReport(f: FormData) {
  const me = await requireAdmin();
  await q("update reports set status='resolved' where id::text=$1", [String(f.get("id"))]);
  await log(me.id, "report resolved", String(f.get("id")));
}
export async function addCategory(f: FormData) {
  const me = await requireAdmin();
  const name = String(f.get("name")).trim().slice(0, 30), icon = String(f.get("icon")).trim().slice(0, 4) || "📦";
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug.length < 2) return;
  await q("insert into categories (slug,name,icon) values ($1,$2,$3) on conflict do nothing", [slug, name, icon]);
  await log(me.id, "category added", name);
}
export async function removeCategory(f: FormData) {
  const me = await requireAdmin();
  const slug = String(f.get("slug"));
  const gone = await one("delete from categories c where slug=$1 and not exists(select 1 from products p where p.category=c.slug) returning 1", [slug]);
  if (gone) await log(me.id, "category removed", slug);
}
