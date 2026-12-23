import { Glyph } from "@/components/icons";
import Link from "next/link";
import type { Card } from "@/lib/queries";

export function Icon({ id, name, className = "size-14" }: { id: string | null; name: string; className?: string }) {
  return id
    ? <img src={`/media/${id}`} alt="" loading="lazy" className={`${className} shrink-0 rounded-2xl object-cover`} />
    : <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-2xl bg-brand/12 font-display text-2xl text-brand`}>{name[0]?.toUpperCase()}</span>;
}
export const Verified = () => <span title="Publisher verified by MultiStore" aria-label="Verified publisher" className="text-brand"><Glyph name="verified" /></span>;

export function ProductCard({ p }: { p: Card }) {
  return (
    <Link href={`/p/${p.slug}`} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:-translate-y-0.5 hover:border-brand">
      {p.thumbnail_id && <img src={`/media/${p.thumbnail_id}`} alt="" loading="lazy" className="aspect-video w-full object-cover" />}
      <div className="flex gap-3 p-4">
        <Icon id={p.icon_id} name={p.name} />
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-brand">{p.name}</h3>
          <p className="truncate text-xs text-mute">{p.publisher} {p.verified && <Verified />}</p>
          <p className="mt-1 line-clamp-2 text-sm text-mute">{p.summary}</p>
          <p className="mt-2 text-xs text-mute">{p.reviews ? <><Glyph name="star" filled /> {p.rating} · </> : null}{p.downloads} download{p.downloads === 1 ? "" : "s"}</p>
        </div>
      </div>
    </Link>
  );
}
export const Grid = ({ items }: { items: Card[] }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="rounded-2xl border border-dashed border-line p-8 text-center text-mute">{children}</div>;
export function Section({ title, href, items }: { title: string; href?: string; items: Card[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-baseline justify-between"><h2 className="text-2xl">{title}</h2>{href && <Link href={href} className="text-sm text-brand">See all <Glyph name="right" /></Link>}</div>
      <Grid items={items} />
    </section>
  );
}
