import { Glyph } from "@/components/icons";
import Link from "next/link";
import { q } from "@/lib/db";
export const metadata = { title: "Categories" };
export default async function Categories() {
  const cats = await q<{ slug: string; name: string; icon: string; n: number }>(
    `select c.slug,c.name,c.icon,count(p.id)::int n from categories c left join products p on p.category=c.slug and p.status='approved' group by c.slug order by c.position,c.name`);
  return (<><h1 className="mb-5 text-3xl">Categories</h1>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cats.map((c) => <Link key={c.slug} href={`/explore?category=${c.slug}`} className="panel hover:border-brand">
      <Glyph name={c.slug} className="size-8 text-brand" /><p className="mt-2 font-semibold">{c.name}</p><p className="text-sm text-mute">{c.n} products</p></Link>)}</div></>);
}
