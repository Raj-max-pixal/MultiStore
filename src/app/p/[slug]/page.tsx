import { MULTIMAX_APPS } from "@/lib/brand";
import { Glyph, Stars } from "@/components/icons";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { one, q } from "@/lib/db";
import { currentUser, visitorId } from "@/lib/auth";
import { cards, SORTS } from "@/lib/queries";
import { ActionForm, ShareButton } from "@/components/forms";
import { Icon, Section, Verified, kind } from "@/components/ui";
import { addComment, deleteComment, replyReview, reportProduct, saveReview, toggleBookmark, toggleFollow, toggleLike } from "@/app/actions/social";

const load = cache(async (slug: string) => one<any>(
  `select p.*, to_char(p.release_date,'DD Mon YYYY') released, c.name category_name, u.display_name publisher, u.handle, u.verified, u.suspended
   from products p join users u on u.id=p.owner_id join categories c on c.slug=p.category where p.slug=$1`, [slug]));
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ published?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p || p.status !== "approved" || p.suspended) return { title: "Product", robots: { index: false } };
  return { title: p.name, description: p.summary, openGraph: { title: p.name, description: p.summary, images: p.thumbnail_id || p.icon_id ? [`/media/${p.thumbnail_id || p.icon_id}`] : [] } };
}
const youtube = (u: string) => u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1];
const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

export default async function Product({ params, searchParams }: Props) {
  const p = await load((await params).slug);
  const me = await currentUser();
  if (!p) notFound();
  const owner = me?.id === p.owner_id, staff = owner || me?.role === "admin";
  if ((p.status !== "approved" || p.suspended) && !staff) notFound();
  const live = p.status === "approved" && !p.suspended;
  if (live && !owner) await q("insert into product_views (product_id,visitor) values ($1,$2) on conflict do nothing", [p.id, await visitorId()]);

  const [shots, versions, reviews, comments, stats, mine, related] = await Promise.all([
    q<{ upload_id: string }>("select upload_id from product_media where product_id=$1 order by position", [p.id]),
    q<any>(`select v.id,v.version,v.changelog,v.status,v.external_url,u.sha256,u.size,u.filename, to_char(v.created_at,'DD Mon YYYY') date
      from product_versions v left join uploads u on u.id=v.upload_id where v.product_id=$1 and (v.status='approved' or $2) order by v.created_at desc`, [p.id, !!staff]),
    q<any>("select r.*,u.display_name,u.handle from reviews r join users u on u.id=r.user_id where product_id=$1 and not u.suspended order by r.created_at desc limit 50", [p.id]),
    q<any>("select c.id,c.body,c.user_id,u.display_name,u.handle from comments c join users u on u.id=c.user_id where product_id=$1 and not u.suspended order by c.created_at desc limit 50", [p.id]),
    one<any>(`select (select count(*) from product_likes where product_id=$1)::int likes, (select count(*) from download_events where product_id=$1)::int downloads,
      (select round(avg(rating),1) from reviews where product_id=$1)::float rating`, [p.id]),
    me ? one<any>(`select exists(select 1 from product_likes where user_id=$1 and product_id=$2) liked, exists(select 1 from bookmarks where user_id=$1 and product_id=$2) saved,
      exists(select 1 from follows where follower_id=$1 and publisher_id=$3) following`, [me.id, p.id, p.owner_id]) : undefined,
    cards("p.id<>$1 and (p.category=$2 or p.tags && $3)", [p.id, p.category, p.tags], SORTS.trending, 3),
  ]);
  const latest = versions.find((v) => (v.status === "approved" || !live) && (v.sha256 || v.external_url));
  const yt = youtube(p.video_url);
  const source = /^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(latest?.external_url ?? "");
  const file = latest?.external_url?.match(/\.(apk|exe)$/i)?.[1].toLowerCase();
  const verb = file ? `Download for ${file === "apk" ? "Android" : "Windows"}` : source ? "Source code" : p.category === "books" ? "Read / Download" : p.category === "games" && latest ? "Download game" : "Download";
  const hidden = <input type="hidden" name="product" value={p.id} />;
  const ext = { target: "_blank", rel: "noopener noreferrer nofollow ugc" };
  const { published } = await searchParams;

  return (
    <article>
      {published === "pending" && <p role="status" className="panel mb-4 border-brand">Submitted! It goes public after a moderator approves it.</p>}
      {published === "approved" && <p role="status" className="panel mb-4 border-brand"><Glyph name="check" /> Your product is live.</p>}
      {!live && <p className="panel mb-4">Status: <b>{p.status}</b>. Only you and moderators can see this page.{p.moderation_note && ` Note: ${p.moderation_note}`}</p>}
      <header className="flex items-center gap-5">
        <Icon id={p.icon_id} name={p.name} className="size-20 sm:size-32" />
        <div className="min-w-0">
          <h1 className="text-2xl break-words sm:text-4xl">{p.name}</h1>
          <p className="font-medium"><Link href={`/u/${p.handle}`} className="text-brand">{p.publisher}</Link> {p.verified && <Verified />}</p>
          {MULTIMAX_APPS.includes(p.slug) && <p className="flex items-center gap-1.5 text-sm font-medium"><img src="/brand/multimax.svg" alt="" className="h-4 w-4" /> A Multimax app</p>}
          <p className="text-xs text-mute">{p.verified ? "Verified publisher" : "Unverified publisher — download with care"}</p>
        </div>
      </header>
      <dl className="mt-5 flex divide-x divide-line text-center">
        {[[stats.rating ? <>{stats.rating} <Glyph name="star" filled /></> : "New", stats.rating ? `${reviews.length} review${reviews.length === 1 ? "" : "s"}` : "No ratings"],
          [stats.downloads, "Downloads"], [latest?.size ? size(Number(latest.size)) : <Glyph name={p.category} className="size-5" />, latest?.size ? "Size" : p.category_name], [stats.likes, "Likes"]]
          .map(([value, label], i) => <div key={i} className="flex min-w-0 flex-1 flex-col-reverse px-2"><dt className="truncate text-xs text-mute">{label}</dt><dd className="text-sm font-semibold">{value}</dd></div>)}
      </dl>
      <div className="mt-5 grid gap-2 sm:flex">
        {latest && !source && <a className="btn sm:min-w-64" href={`/api/files/${latest.id}`} {...(latest.sha256 || file ? {} : ext)}>{file === "apk" ? "Install" : verb}{latest.size ? ` · ${size(Number(latest.size))}` : ""}</a>}
        {p.website_url && <a className={latest && !source ? "btn-ghost" : "btn sm:min-w-64"} href={p.website_url} {...ext}>{p.category === "games" ? "Play" : "Open"}</a>}
        {latest && source && <a className={p.website_url ? "btn-ghost" : "btn sm:min-w-64"} href={`/api/files/${latest.id}`} {...ext}>{verb}</a>}
      </div>
      {file === "apk" && <p className="mt-2 text-sm text-mute">Android app: after it downloads, open the file and tap Install. Android may ask you to allow installs from your browser.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {p.demo_url && <a className="btn-ghost" href={p.demo_url} {...ext}>Demo</a>}
        {p.video_url && <a className="btn-ghost" href={yt ? "#video" : p.video_url} {...(yt ? {} : ext)}>Watch video</a>}
        <form action={toggleLike}>{hidden}<button className="btn-ghost" aria-pressed={!!mine?.liked}><Glyph name="heart" filled={!!mine?.liked} /> {mine?.liked ? "Liked" : "Like"}</button></form>
        <form action={toggleBookmark}>{hidden}<button className="btn-ghost" aria-pressed={!!mine?.saved}><Glyph name="star" filled={!!mine?.saved} /> {mine?.saved ? "Saved" : "Save"}</button></form>
        <ShareButton title={p.name} />
        {owner && <Link href={`/edit/${p.id}`} className="btn-ghost">Edit</Link>}
      </div>

      {shots.length > 0 && <div className="rail mt-6">{shots.map((s, i) => <a key={s.upload_id} href={`/media/${s.upload_id}`}><img src={`/media/${s.upload_id}`} alt={`${p.name} screenshot ${i + 1}`} className="h-56 max-w-[85vw] rounded-2xl border border-line object-contain sm:h-80" /></a>)}</div>}
      {yt && <iframe id="video" className="mt-6 aspect-video w-full rounded-2xl" src={`https://www.youtube-nocookie.com/embed/${yt}`} title={`${p.name} video`} allow="encrypted-media; picture-in-picture" allowFullScreen />}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="panel"><h2 className="mb-2 text-xl">About this {kind(p.category).toLowerCase()}</h2><p className="break-words whitespace-pre-wrap">{p.description}</p>
            <p className="mt-3 flex flex-wrap gap-2">{p.tags.map((t: string) => <Link key={t} className="chip" href={`/explore?q=${encodeURIComponent(t)}`}>#{t}</Link>)}</p></section>

          <section className="panel"><h2 className="mb-3 text-xl">Ratings and reviews</h2>
            {live && !owner && <ActionForm action={saveReview} submit="Post review" className="mb-4 space-y-2">{hidden}
              <select name="rating" aria-label="Stars" className="input !w-auto" defaultValue={reviews.find((r) => r.user_id === me?.id)?.rating ?? 5}>{[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}</select>
              <textarea name="body" aria-label="Review" maxLength={2000} rows={2} className="input" placeholder="What did you think?" defaultValue={reviews.find((r) => r.user_id === me?.id)?.body} />
            </ActionForm>}
            {!reviews.length && <p className="text-mute">No reviews yet.</p>}
            {reviews.map((r) => <div key={r.user_id} className="border-t border-line py-3">
              <p className="text-sm font-semibold">{r.display_name} <span className="text-brand"><Stars n={r.rating} /></span></p>
              <p className="break-words whitespace-pre-wrap">{r.body}</p>
              {r.reply && <p className="mt-2 border-l-2 border-brand pl-3 text-sm"><b>{p.publisher}:</b> {r.reply}</p>}
              {owner && live && <form action={replyReview} className="mt-2 flex gap-2">{hidden}<input type="hidden" name="user" value={r.user_id} /><input name="reply" aria-label="Reply" maxLength={1000} defaultValue={r.reply} placeholder="Reply as publisher" className="input" /><button className="btn-ghost">Reply</button></form>}
            </div>)}
          </section>

          <section className="panel"><h2 className="mb-3 text-xl">Comments</h2>
            {live && <ActionForm action={addComment} submit="Comment" className="mb-3 space-y-2">{hidden}<textarea name="body" aria-label="Comment" required maxLength={1000} rows={2} className="input" placeholder="Ask a question or share feedback" /></ActionForm>}
            {comments.map((c) => <div key={c.id} className="flex justify-between gap-3 border-t border-line py-2">
              <p className="min-w-0 break-words"><b className="text-sm">{c.display_name}</b><br />{c.body}</p>
              {live && me && (staff || me.id === c.user_id) && <form action={deleteComment}>{hidden}<input type="hidden" name="comment" value={c.id} /><button className="text-xs text-mute">Delete</button></form>}
            </div>)}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="panel text-sm"><h2 className="mb-2 text-xl">Information</h2>
            <dl className="space-y-1">{[["Developer", p.developer], ["Version", latest?.version], ["Platforms", p.platforms.join(", ")], ["Released", p.released], ["Requires", p.requirements]]
              .filter(([, v]) => v).map(([k, v]) => <div key={k as string}><dt className="inline text-mute">{k}: </dt><dd className="inline break-words">{v}</dd></div>)}</dl>
            {latest?.sha256 && <p className="mt-3 text-xs text-mute">SHA-256 (compare after download)<br /><code className="break-all">{latest.sha256}</code></p>}
          </section>
          {versions.length > 0 && <section className="panel text-sm"><h2 className="mb-2 text-xl">Version history</h2>
            {versions.map((v) => <div key={v.id} className="border-t border-line py-2"><p><b>{v.version}</b> · {v.date} {v.status !== "approved" && <span className="chip">{v.status}</span>}</p>
              {v.changelog && <p className="whitespace-pre-wrap text-mute">{v.changelog}</p>}
              {(v.sha256 || v.external_url) && <a className="text-brand" href={`/api/files/${v.id}`} {...(v.sha256 ? {} : ext)}>Get this version</a>}</div>)}
          </section>}
          <section className="panel"><p className="font-semibold"><Link href={`/u/${p.handle}`}>{p.publisher}</Link></p>
            {!owner && <form action={toggleFollow} className="mt-2"><input type="hidden" name="publisher" value={p.owner_id} /><button className="btn-ghost">{mine?.following ? <><Glyph name="check" /> Following</> : "Follow"}</button></form>}</section>
          {live && !owner && <details className="panel"><summary className="cursor-pointer text-sm">Report this product</summary>
            <ActionForm action={reportProduct} submit="Send report" className="mt-3 space-y-2">{hidden}
              <select name="reason" aria-label="Reason" className="input"><option value="copyright">Copyright violation</option><option value="malware">Malware or unsafe</option><option value="spam">Spam or scam</option><option value="inappropriate">Inappropriate content</option><option value="other">Other</option></select>
              <textarea name="details" aria-label="Details" maxLength={1000} className="input" placeholder="Details" /></ActionForm></details>}
        </aside>
      </div>
      <Section title="Related products" items={related} />
    </article>
  );
}
