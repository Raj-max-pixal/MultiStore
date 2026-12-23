import { Glyph } from "@/components/icons";
import Link from "next/link";
import { Empty, Grid } from "@/components/ui";
import { cards, categories, SORTS } from "@/lib/queries";
import { PLATFORMS } from "@/lib/platforms";

export const metadata = { title: "Explore" };
export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 100) : "");
  const term = one("q").trim(), category = one("category"), platform = one("platform");
  const sort = (Object.hasOwn(SORTS, one("sort")) ? one("sort") : "new") as keyof typeof SORTS;
  const page = Math.min(Math.max(Math.trunc(Number(one("page"))) || 1, 1), 500);
  const where: string[] = [], params: unknown[] = [];
  const add = (v: unknown) => `$${params.push(v)}`;
  // Prefix matching, so "calc" finds "calculator" while typing.
  const words = term.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.slice(0, 8);
  let order: string = SORTS[sort];
  if (words) {
    const t = add(words.map((w) => `${w}:*`).join(" & "));
    where.push(`p.search @@ to_tsquery('simple',${t})`);
    if (!one("sort")) order = `ts_rank(p.search, to_tsquery('simple',${t})) desc, p.created_at desc`;
  } else if (term) where.push("false");
  if (category) where.push(`p.category=${add(category)}`);
  if (platform) where.push(`${add(platform)} = any(p.platforms)`);
  const [items, cats] = await Promise.all([cards(where.join(" and ") || "true", params, order, 25, (page - 1) * 24), categories()]);
  const href = (n: number) => `/explore?${new URLSearchParams({ q: term, category, platform, sort: one("sort"), page: String(n) })}`;
  return (
    <>
      <h1 className="text-3xl">{term ? `Results for “${term}”` : cats.find((c) => c.slug === category)?.name ?? "Explore"}</h1>
      <form className="my-5 grid grid-cols-2 gap-2 md:grid-cols-5" key={`${term}|${category}|${platform}|${sort}`}>
        <input name="q" defaultValue={term} placeholder="Search products" aria-label="Search products" className="input col-span-2 md:col-span-1" />
        <select name="category" defaultValue={category} aria-label="Category" className="input"><option value="">All categories</option>{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
        <select name="platform" defaultValue={platform} aria-label="Platform" className="input"><option value="">Any platform</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select>
        <select name="sort" defaultValue={one("sort")} aria-label="Sort" className="input"><option value="">{term ? "Best match" : "Newest"}</option>{term && <option value="new">Newest</option>}<option value="trending">Trending</option><option value="rating">Top rated</option><option value="downloads">Most downloaded</option></select>
        <button className="btn">Apply</button>
      </form>
      {items.length ? <Grid items={items.slice(0, 24)} /> : <Empty>No products match. Try fewer filters.</Empty>}
      <div className="mt-6 flex justify-center gap-3">
        {page > 1 && <Link className="btn-ghost" href={href(page - 1)}><Glyph name="left" /> Previous</Link>}
        {items.length > 24 && <Link className="btn-ghost" href={href(page + 1)}>Next <Glyph name="right" /></Link>}
      </div>
    </>
  );
}
