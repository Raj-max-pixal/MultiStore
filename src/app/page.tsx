import { Glyph } from "@/components/icons";
import Link from "next/link";
import { Empty, Icon, kind, ProductCard, Section, Verified } from "@/components/ui";
import { cards, categories, SORTS } from "@/lib/queries";
import { MULTIMAX_APPS } from "@/lib/brand";
import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";

export default async function Home() {
  const me = await currentUser();
  const [cats, featured, apps, games, sites, recent, videos, ai, books, forYou, creators] = await Promise.all([
    categories(),
    cards("p.featured", [], SORTS.new, 15),
    cards("p.category='apps'", [], SORTS.trending, 15),
    cards("p.category='games'", [], SORTS.trending, 15),
    cards("p.category='websites'", [], SORTS.new, 15),
    cards("true", [], SORTS.trending, 9),
    cards("p.category='videos'", [], SORTS.new, 10),
    cards("p.category='ai-tools'", [], SORTS.trending, 15),
    cards("p.category in ('books','education')", [], SORTS.new, 15),
    // Recommended: same categories or publishers as what you liked or saved, excluding what you already have.
    me ? cards(`p.owner_id<>$1 and p.id not in (select product_id from bookmarks where user_id=$1 union select product_id from product_likes where user_id=$1)
        and (p.category in (select x.category from products x join (select product_id from bookmarks where user_id=$1 union select product_id from product_likes where user_id=$1) m on m.product_id=x.id)
          or p.owner_id in (select publisher_id from follows where follower_id=$1))`, [me.id], SORTS.trending, 15) : Promise.resolve([]),
    q<{ handle: string; display_name: string; verified: boolean; n: number; followers: number }>(
      `select u.handle,u.display_name,u.verified,count(p.id)::int n,(select count(*)::int from follows f where f.publisher_id=u.id) followers
       from users u join products p on p.owner_id=u.id and p.status='approved' where not u.suspended group by u.id order by followers desc, n desc limit 8`),
  ]);
  const family = await cards("p.slug = any($1)", [MULTIMAX_APPS], "array_position($1, p.slug)", 12);
  const chips = [["For you", "/", "home"], ...cats.filter((c) => c.slug !== "other").map((c) => [c.name, `/explore?category=${c.slug}`, c.slug])];
  const watch = videos.filter((v) => v.thumbnail_id);
  return (
    <>
      <h1 className="sr-only">Everything Digital. One Marketplace.</h1>
      <nav aria-label="Categories" className="rail !gap-2">{chips.map(([name, href, icon], i) => <Link key={href} href={href} className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${i ? "border-line" : "border-brand bg-brand/10 text-brand"}`}><Glyph name={icon} />{name}</Link>)}</nav>
      {!recent.length && <div className="mt-10"><Empty>Nothing has been published yet. <Link href="/publish" className="text-brand underline">Be the first creator.</Link></Empty></div>}
      {featured.length > 0 && <section aria-label="Featured" className="rail mt-5">{featured.map((p) => <Link key={p.id} href={`/p/${p.slug}`} className="w-[85%] sm:w-96">
        {p.thumbnail_id ? <img src={`/media/${p.thumbnail_id}`} alt="" className="aspect-video w-full rounded-2xl border border-line object-cover object-top" /> : <div className="grid aspect-video place-items-center rounded-2xl bg-brand/10"><Icon id={p.icon_id} name={p.name} className="size-20" /></div>}
        <div className="mt-2 flex items-center gap-3"><Icon id={p.icon_id} name={p.name} className="size-11" />
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.name}</p><p className="truncate text-xs text-mute">{kind(p.category)} · {p.summary}</p></div>
          <span className="rounded-full bg-brand px-4 py-1.5 text-sm font-medium text-on-brand">View</span></div>
      </Link>)}</section>}
      <Section title="Made by Multimax" items={family} />
      <Section title="Recommended for you" items={forYou} />
      <Section title="Apps" href="/explore?category=apps" items={apps} />
      <Section title="Games" href="/explore?category=games" items={games} />
      <Section title="AI tools" href="/explore?category=ai-tools" items={ai} />
      <Section title="Websites" href="/explore?category=websites" items={sites} />
      {watch.length > 0 && <section className="mt-8"><h2 className="mb-3 text-xl">Watch</h2><div className="rail">{watch.map((v) => <Link key={v.id} href={`/p/${v.slug}`} className="w-64">
        <span className="relative block"><img src={`/media/${v.thumbnail_id}`} alt="" loading="lazy" className="aspect-video w-full rounded-2xl object-cover" /><span className="absolute inset-0 grid place-items-center"><span className="grid size-12 place-items-center rounded-full bg-black/60 text-white"><Glyph name="videos" className="size-6" /></span></span></span>
        <p className="mt-2 truncate text-sm">{v.name}</p></Link>)}</div></section>}
      {recent.length > 0 && <section className="mt-8"><h2 className="mb-2 text-xl">Top charts</h2><div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{recent.map((p, i) => <ProductCard key={p.id} p={p} rank={i + 1} />)}</div></section>}
      <Section title="Books and learning" href="/explore?category=education" items={books} />
      {creators.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Popular Creators</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{creators.map((c) => <Link key={c.handle} href={`/u/${c.handle}`} className="panel hover:border-brand">
          <p className="truncate font-semibold">{c.display_name} {c.verified && <Verified />}</p><p className="text-xs text-mute">{c.n} products · {c.followers} followers</p></Link>)}</div>
      </section>}
    </>
  );
}
