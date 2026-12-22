import Link from "next/link";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { setPublished } from "@/app/actions/products";
import { Empty, Icon } from "@/components/ui";

export const metadata = { title: "My products" };
export default async function Dashboard() {
  const me = await requireUser("/dashboard");
  const [items, days, activity] = await Promise.all([
    q<any>(`select p.id,p.slug,p.name,p.status,p.icon_id,
      (select count(*) from product_views v where v.product_id=p.id)::int views,
      (select count(*) from download_events d where d.product_id=p.id)::int downloads,
      (select count(*) from product_likes l where l.product_id=p.id)::int likes,
      (select count(*) from bookmarks b where b.product_id=p.id)::int saves,
      (select count(*) from reviews r where r.product_id=p.id)::int reviews,
      (select count(*) from comments c where c.product_id=p.id)::int comments
      from products p where owner_id=$1 order by updated_at desc`, [me.id]),
    q<{ day: string; views: number; downloads: number }>(
      `select to_char(d,'DD Mon') as day,
        (select count(*) from product_views v join products p on p.id=v.product_id where p.owner_id=$1 and v.day=d::date)::int views,
        (select count(*) from download_events e join products p on p.id=e.product_id where p.owner_id=$1 and e.day=d::date)::int downloads
       from generate_series(current_date-13, current_date, interval '1 day') d order by d`, [me.id]),
    q<any>("select id,message,href, to_char(created_at,'DD Mon') date from notifications where user_id=$1 order by created_at desc limit 8", [me.id]),
  ]);
  const sum = (k: string) => items.reduce((a, p) => a + p[k], 0);
  const peak = Math.max(1, ...days.map((d) => d.views));
  return (<>
    <div className="mb-5 flex items-center justify-between"><h1 className="text-3xl">My products</h1><Link href="/publish" className="btn">Publish new</Link></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[["Products", items.length], ["Views", sum("views")], ["Downloads", sum("downloads")], ["Engagement", sum("likes") + sum("saves") + sum("reviews") + sum("comments")]].map(([k, v]) =>
      <div key={k} className="panel"><p className="text-sm text-mute">{k}</p><p className="font-display text-3xl">{v}</p></div>)}</div>
    <section className="panel mt-4"><h2 className="mb-3 text-lg">Views, last 14 days</h2>
      <div className="flex h-32 items-end gap-1">{days.map((d) => <div key={d.day} title={`${d.day}: ${d.views} views, ${d.downloads} downloads`} className="flex-1 rounded-t bg-brand" style={{ height: `${(d.views / peak) * 100}%`, minHeight: 2 }} />)}</div>
      <div className="mt-1 flex justify-between text-xs text-mute"><span>{days[0].day}</span><span>peak {peak === 1 && !sum("views") ? 0 : peak}</span><span>{days[13].day}</span></div></section>
    <div className="mt-6 space-y-3">
      {!items.length && <Empty>You haven&apos;t published anything yet.</Empty>}
      {items.map((p) => <div key={p.id} className="panel flex flex-wrap items-center gap-3">
        <Icon id={p.icon_id} name={p.name} className="size-12" />
        <div className="min-w-0 flex-1 basis-40"><Link href={`/p/${p.slug}`} className="font-semibold">{p.name}</Link> <span className="chip">{p.status}</span>
          <p className="text-xs text-mute">{p.views} views · {p.downloads} downloads · {p.likes} likes · {p.reviews} reviews · {p.comments} comments</p></div>
        <Link href={`/edit/${p.id}`} className="btn-ghost">Edit / versions</Link>
        <form action={setPublished}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="publish" value={p.status === "unpublished" ? "1" : "0"} /><button className="btn-ghost">{p.status === "unpublished" ? "Republish" : "Unpublish"}</button></form>
      </div>)}
    </div>
    {activity.length > 0 && <section className="panel mt-6"><h2 className="mb-2 text-lg">Recent activity</h2>{activity.map((a) => <p key={a.id} className="border-t border-line py-2 text-sm"><Link href={a.href}>{a.message}</Link> <span className="text-mute">· {a.date}</span></p>)}</section>}
  </>);
}
