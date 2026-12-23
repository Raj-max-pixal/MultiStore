import { Glyph } from "@/components/icons";
import Link from "next/link";
import { Empty, Section, Verified } from "@/components/ui";
import { cards, categories, SORTS } from "@/lib/queries";
import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";

export default async function Home() {
  const me = await currentUser();
  const [cats, featured, apps, games, sites, recent, books, forYou, creators] = await Promise.all([
    categories(),
    cards("p.featured", [], SORTS.new, 6),
    cards("p.category='apps'", [], SORTS.trending, 6),
    cards("p.category='games'", [], SORTS.trending, 6),
    cards("p.category='websites'", [], SORTS.new, 6),
    cards("true", [], SORTS.new, 6),
    cards("p.category in ('books','education')", [], SORTS.new, 6),
    // Recommended: same categories or publishers as what you liked or saved, excluding what you already have.
    me ? cards(`p.owner_id<>$1 and p.id not in (select product_id from bookmarks where user_id=$1 union select product_id from product_likes where user_id=$1)
        and (p.category in (select x.category from products x join (select product_id from bookmarks where user_id=$1 union select product_id from product_likes where user_id=$1) m on m.product_id=x.id)
          or p.owner_id in (select publisher_id from follows where follower_id=$1))`, [me.id], SORTS.trending, 6) : Promise.resolve([]),
    q<{ handle: string; display_name: string; verified: boolean; n: number; followers: number }>(
      `select u.handle,u.display_name,u.verified,count(p.id)::int n,(select count(*)::int from follows f where f.publisher_id=u.id) followers
       from users u join products p on p.owner_id=u.id and p.status='approved' where not u.suspended group by u.id order by followers desc, n desc limit 8`),
  ]);
  return (
    <>
      <section className="rounded-3xl bg-[#1d1a4d] px-6 py-14 text-center text-white sm:py-20">
        <h1 className="mx-auto max-w-3xl text-4xl leading-tight sm:text-6xl">Everything Digital. One Marketplace.</h1>
        <p className="mx-auto mt-4 max-w-xl text-white/75">Discover amazing apps, games, websites, books and more. Publish your creations for free and share them with the world.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/explore" className="btn !bg-white !text-[#1d1a4d]">Explore Now</Link>
          <Link href="/publish" className="btn border border-white/40 !bg-transparent !text-white">Publish for Free</Link>
        </div>
      </section>
      <section className="mt-8 grid grid-cols-5 gap-2 sm:grid-cols-10" aria-label="Browse categories">
        {cats.map((c) => <Link key={c.slug} href={`/explore?category=${c.slug}`} className="flex flex-col items-center rounded-2xl border border-line bg-card py-3 text-center text-xs hover:border-brand"><Glyph name={c.slug} className="mb-1 size-7 text-brand" />{c.name}</Link>)}
      </section>
      {!recent.length && <div className="mt-10"><Empty>Nothing has been published yet. <Link href="/publish" className="text-brand underline">Be the first creator.</Link></Empty></div>}
      <Section title="Featured Products" items={featured} />
      <Section title="Trending Applications" href="/explore?category=apps&sort=trending" items={apps} />
      <Section title="Popular Games" href="/explore?category=games&sort=trending" items={games} />
      <Section title="Featured Websites" href="/explore?category=websites" items={sites} />
      <Section title="Recently Published" href="/explore" items={recent} />
      <Section title="Books and Learning" href="/explore?category=books" items={books} />
      <Section title="Recommended for you" items={forYou} />
      {creators.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Popular Creators</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{creators.map((c) => <Link key={c.handle} href={`/u/${c.handle}`} className="panel hover:border-brand">
          <p className="truncate font-semibold">{c.display_name} {c.verified && <Verified />}</p><p className="text-xs text-mute">{c.n} products · {c.followers} followers</p></Link>)}</div>
      </section>}
    </>
  );
}
