"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { one, q, tx } from "@/lib/db";
import { rateLimit, requireUser } from "@/lib/auth";
import { moderationOn, productSchema, versionSchema } from "@/lib/validate";
import { removeObject } from "@/lib/storage";
import { notifyFollowers } from "@/lib/notify";
import type { State } from "./auth";

const readProduct = (f: FormData) => productSchema.safeParse({
  ...Object.fromEntries(["category","name","summary","description","tags","developer","requirements","release_date","website_url","demo_url","video_url","icon_id","thumbnail_id"].map((k) => [k, String(f.get(k) ?? "")])),
  platforms: f.getAll("platforms"),
  screenshots: f.getAll("screenshots"),
});
const readVersion = (f: FormData) => versionSchema.safeParse(
  Object.fromEntries(["version","changelog","upload_id","external_url"].map((k) => [k, String(f.get(k) ?? "")])));

/** Every referenced upload must be a finished upload of the right kind, owned by this user. */
async function ownsUploads(userId: string, ids: string[], kind: "image" | "file") {
  if (!ids.length) return true;
  const r = await one<{ n: number }>("select count(*)::int n from uploads where id = any($1) and user_id=$2 and kind=$3 and ready", [ids, userId, kind]);
  return r!.n === new Set(ids).size;
}
async function setMedia(c: PoolClient, productId: string, ids: string[]) {
  await c.query("delete from product_media where product_id=$1", [productId]);
  for (const [i, id] of [...new Set(ids)].entries()) await c.query("insert into product_media values ($1,$2,$3)", [productId, id, i]);
}

export async function publishProduct(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/publish");
  const p = readProduct(f), v = readVersion(f);
  if (!p.success) return { error: p.error.issues[0].message };
  if (!v.success) return { error: v.error.issues[0].message };
  const d = p.data, ver = v.data;
  if (!ver.upload_id && !ver.external_url && !d.website_url && !d.video_url && !d.demo_url)
    return { error: "Add at least one way to get your product: a file, download link, website, demo or video." };
  if (!(await ownsUploads(me.id, [d.icon_id, d.thumbnail_id, ...d.screenshots].filter(Boolean), "image"))) return { error: "An image upload is missing. Upload it again." };
  if (!(await ownsUploads(me.id, ver.upload_id ? [ver.upload_id] : [], "file"))) return { error: "The file upload is missing. Upload it again." };
  if (!(await one("select 1 from categories where slug=$1", [d.category]))) return { error: "Pick a product type." };
  if (!(await rateLimit(`publish:${me.id}`, 10, 86400))) return { error: "Daily limit reached: 10 new products per day." };

  const slug = `${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "product"}-${randomBytes(3).toString("hex")}`;
  const status = moderationOn() ? "pending" : "approved";
  const id = await tx(async (c) => {
    const { rows } = await c.query(
      `insert into products (owner_id,slug,category,name,summary,description,tags,platforms,developer,requirements,release_date,website_url,demo_url,video_url,icon_id,thumbnail_id,status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning id`,
      [me.id, slug, d.category, d.name, d.summary, d.description, d.tags, d.platforms, d.developer, d.requirements, d.release_date || null,
       d.website_url, d.demo_url, d.video_url, d.icon_id || null, d.thumbnail_id || null, status]);
    await setMedia(c, rows[0].id, d.screenshots);
    await c.query("insert into product_versions (product_id,version,changelog,upload_id,external_url,status) values ($1,$2,$3,$4,$5,$6)",
      [rows[0].id, ver.version, ver.changelog, ver.upload_id || null, ver.external_url, status]);
    return rows[0].id as string;
  });
  if (status === "approved") await notifyFollowers(me.id, `${me.display_name} published ${d.name}`, `/p/${slug}`);
  redirect(`/p/${slug}?published=${id ? status : ""}`);
}

const owned = (id: string, userId: string) =>
  one<{ id: string; slug: string; name: string; status: string }>("select id,slug,name,status from products where id::text=$1 and owner_id=$2", [id, userId]);

export async function updateProduct(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/dashboard");
  const prod = await owned(String(f.get("id")), me.id);
  if (!prod) return { error: "Product not found." };
  if (!(await rateLimit(`edit:${me.id}`, 60, 3600))) return { error: "Too many edits. Try later." };
  const p = readProduct(f);
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (!(await ownsUploads(me.id, [d.icon_id, d.thumbnail_id, ...d.screenshots].filter(Boolean), "image"))) return { error: "An image upload is missing." };
  if (!(await one("select 1 from categories where slug=$1", [d.category]))) return { error: "Pick a product type." };
  // With moderation on, changed listings are reviewed again so approved pages can't be swapped for something else.
  const status = prod.status === "unpublished" ? "unpublished" : moderationOn() ? "pending" : "approved";
  await tx(async (c) => {
    await c.query(
      `update products set category=$2,name=$3,summary=$4,description=$5,tags=$6,platforms=$7,developer=$8,requirements=$9,release_date=$10,
       website_url=$11,demo_url=$12,video_url=$13,icon_id=$14,thumbnail_id=$15,status=$16,updated_at=now() where id=$1`,
      [prod.id, d.category, d.name, d.summary, d.description, d.tags, d.platforms, d.developer, d.requirements, d.release_date || null,
       d.website_url, d.demo_url, d.video_url, d.icon_id || null, d.thumbnail_id || null, status]);
    await setMedia(c, prod.id, d.screenshots);
  });
  revalidatePath(`/p/${prod.slug}`);
  return { ok: status === "pending" ? "Saved. It will reappear publicly after review." : "Saved." };
}

export async function addVersion(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/dashboard");
  const prod = await owned(String(f.get("id")), me.id);
  if (!prod) return { error: "Product not found." };
  const v = readVersion(f);
  if (!v.success) return { error: v.error.issues[0].message };
  const d = v.data;
  if (!d.upload_id && !d.external_url) return { error: "Upload a file or add a download link." };
  if (!(await ownsUploads(me.id, d.upload_id ? [d.upload_id] : [], "file"))) return { error: "The file upload is missing." };
  if (!(await rateLimit(`version:${me.id}`, 20, 86400))) return { error: "Daily version limit reached." };
  const status = moderationOn() ? "pending" : "approved";
  const row = await one("insert into product_versions (product_id,version,changelog,upload_id,external_url,status) values ($1,$2,$3,$4,$5,$6) on conflict do nothing returning id",
    [prod.id, d.version, d.changelog, d.upload_id || null, d.external_url, status]);
  if (!row) return { error: "That version number already exists." };
  await q("update products set updated_at=now() where id=$1", [prod.id]);
  if (status === "approved" && prod.status === "approved") await notifyFollowers(me.id, `${prod.name} updated to ${d.version}`, `/p/${prod.slug}`, prod.id);
  revalidatePath(`/edit/${prod.id}`);
  return { ok: status === "pending" ? "Version submitted for review." : "Version published." };
}

export async function setPublished(f: FormData) {
  const me = await requireUser("/dashboard");
  const prod = await owned(String(f.get("id")), me.id);
  if (!prod) return;
  const publish = f.get("publish") === "1";
  if (publish && prod.status !== "unpublished") return;
  await q("update products set status=$2, updated_at=now() where id=$1",
    [prod.id, publish ? (moderationOn() ? "pending" : "approved") : "unpublished"]);
  revalidatePath("/dashboard");
}

export async function deleteProduct(_: State, f: FormData): Promise<State> {
  const me = await requireUser("/dashboard");
  const prod = await owned(String(f.get("id")), me.id);
  if (!prod) return { error: "Product not found." };
  if (String(f.get("confirm")).trim() !== prod.name) return { error: "Type the product name exactly to delete it." };
  const files = await q<{ id: string; storage_key: string }>(
    `select u.id,u.storage_key from uploads u where u.id in (
       select icon_id from products where id=$1 union select thumbnail_id from products where id=$1
       union select upload_id from product_media where product_id=$1 union select upload_id from product_versions where product_id=$1)`, [prod.id]);
  await q("delete from products where id=$1", [prod.id]);
  for (const u of files) {
    const used = await one(`select 1 where exists(select 1 from products where icon_id=$1 or thumbnail_id=$1)
      or exists(select 1 from product_media where upload_id=$1) or exists(select 1 from product_versions where upload_id=$1)`, [u.id]);
    if (used) continue;
    await q("delete from uploads where id=$1", [u.id]);
    await removeObject(u.storage_key).catch((e) => console.error("could not remove", u.storage_key, e));
  }
  redirect("/dashboard");
}
