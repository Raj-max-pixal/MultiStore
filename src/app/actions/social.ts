"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { one, q } from "@/lib/db";
import { currentUser, rateLimit } from "@/lib/auth";
import { notify } from "@/lib/notify";
import type { State } from "./auth";

type P = { id: string; slug: string; name: string; owner_id: string };
async function ctx(f: FormData) {
  const me = await currentUser();
  const p = await one<P>("select id,slug,name,owner_id from products where id::text=$1 and status='approved'", [String(f.get("product"))]);
  if (!p) redirect("/");
  if (!me) redirect(`/login?next=/p/${p.slug}`);
  return { me, p };
}
const limited = async (id: string) => !(await rateLimit(`social:${id}`, 60, 600));

async function toggle(table: "product_likes" | "bookmarks", f: FormData) {
  const { me, p } = await ctx(f);
  if (await limited(me.id)) return;
  const gone = await one(`delete from ${table} where user_id=$1 and product_id=$2 returning 1`, [me.id, p.id]);
  if (!gone) await q(`insert into ${table} (user_id,product_id) values ($1,$2) on conflict do nothing`, [me.id, p.id]);
  revalidatePath(`/p/${p.slug}`);
}
export async function toggleLike(f: FormData) { await toggle("product_likes", f); }
export async function toggleBookmark(f: FormData) { await toggle("bookmarks", f); }

export async function toggleFollow(f: FormData) {
  const me = await currentUser();
  const who = await one<{ id: string; handle: string }>("select id,handle from users where id::text=$1 and not suspended", [String(f.get("publisher"))]);
  if (!who) redirect("/");
  if (!me) redirect(`/login?next=/u/${who.handle}`);
  if (me.id === who.id || (await limited(me.id))) return;
  const gone = await one("delete from follows where follower_id=$1 and publisher_id=$2 returning 1", [me.id, who.id]);
  if (!gone) {
    await q("insert into follows (follower_id,publisher_id) values ($1,$2) on conflict do nothing", [me.id, who.id]);
    await notify(who.id, `${me.display_name} started following you`, `/u/${me.handle}`);
  }
  revalidatePath("/", "layout");
}
export async function saveReview(_: State, f: FormData): Promise<State> {
  const { me, p } = await ctx(f);
  const rating = Number(f.get("rating")), body = String(f.get("body") ?? "").trim();
  if (p.owner_id === me.id) return { error: "You can't rate your own product." };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Pick 1 to 5 stars." };
  if (body.length > 2000) return { error: "Review is too long." };
  if (await limited(me.id)) return { error: "Slow down a little." };
  const r = await one<{ fresh: boolean }>(
    `insert into reviews (user_id,product_id,rating,body) values ($1,$2,$3,$4)
     on conflict (user_id,product_id) do update set rating=$3, body=$4 returning (xmax=0) fresh`, [me.id, p.id, rating, body]);
  if (r!.fresh) await notify(p.owner_id, `${me.display_name} rated ${p.name} ${rating} out of 5`, `/p/${p.slug}`);
  revalidatePath(`/p/${p.slug}`);
  return { ok: "Review saved." };
}
export async function replyReview(f: FormData) {
  const { me, p } = await ctx(f);
  const reply = String(f.get("reply") ?? "").trim().slice(0, 1000);
  if (p.owner_id !== me.id || (await limited(me.id))) return;
  await q("update reviews set reply=$3 where product_id=$1 and user_id::text=$2", [p.id, String(f.get("user")), reply]);
  revalidatePath(`/p/${p.slug}`);
}
export async function addComment(_: State, f: FormData): Promise<State> {
  const { me, p } = await ctx(f);
  const body = String(f.get("body") ?? "").trim();
  if (!body || body.length > 1000) return { error: "Comments are 1-1000 characters." };
  if (!(await rateLimit(`comment:${me.id}`, 10, 600))) return { error: "Too many comments. Wait a few minutes." };
  await q("insert into comments (user_id,product_id,body) values ($1,$2,$3)", [me.id, p.id, body]);
  if (p.owner_id !== me.id) await notify(p.owner_id, `${me.display_name} commented on ${p.name}`, `/p/${p.slug}`);
  revalidatePath(`/p/${p.slug}`);
  return { ok: "Comment posted." };
}
export async function deleteComment(f: FormData) {
  const { me, p } = await ctx(f);
  await q("delete from comments where id::text=$1 and product_id=$2 and (user_id=$3 or $4 or $5)",
    [String(f.get("comment")), p.id, me.id, p.owner_id === me.id, me.role === "admin"]);
  revalidatePath(`/p/${p.slug}`);
}
export async function reportProduct(_: State, f: FormData): Promise<State> {
  const { me, p } = await ctx(f);
  const reason = String(f.get("reason")), details = String(f.get("details") ?? "").trim().slice(0, 1000);
  if (!["copyright","malware","spam","inappropriate","other"].includes(reason)) return { error: "Pick a reason." };
  if (!(await rateLimit(`report:${me.id}`, 10, 86400))) return { error: "Daily report limit reached." };
  await q(`insert into reports (product_id,user_id,reason,details) values ($1,$2,$3,$4)
    on conflict (product_id,user_id) do update set reason=$3, details=$4, status='open'`, [p.id, me.id, reason, details]);
  return { ok: "Report sent to the moderators." };
}
export async function markAllRead() {
  const me = await currentUser();
  if (me) await q("update notifications set read=true where user_id=$1", [me.id]);
  revalidatePath("/", "layout");
}
