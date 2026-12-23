import { Glyph } from "@/components/icons";
import Link from "next/link";
import type { Card } from "@/lib/queries";

export function Icon({ id, name, className = "size-14" }: { id: string | null; name: string; className?: string }) {
  return id
    ? <img src={`/media/${id}`} alt="" loading="lazy" className={`${className} shrink-0 rounded-[22%] border border-line object-cover`} />
    : <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-[22%] bg-brand/12 font-display text-2xl text-brand`}>{name[0]?.toUpperCase()}</span>;
}
export const Verified = () => <span title="Publisher verified by MultiStore" aria-label="Verified publisher" className="text-brand"><Glyph name="verified" /></span>;

const KIND: Record<string, string> = { apps: "App", games: "Game", websites: "Website", books: "Book", videos: "Video", software: "Software", "ai-tools": "AI tool", education: "Education", resources: "Resource" };
export const kind = (slug: string) => KIND[slug] ?? "Other";
const Meta = ({ p }: { p: Card }) => <>{kind(p.category)}{p.reviews ? <> · {p.rating} <Glyph name="star" filled className="size-3" /></> : null}</>;

/** Store-style list row. */
export function ProductCard({ p, rank }: { p: Card; rank?: number }) {
  return (
    <Link href={`/p/${p.slug}`} className="group flex items-center gap-4 rounded-2xl py-2">
      {rank && <span className="w-5 shrink-0 text-center text-mute">{rank}</span>}
      <Icon id={p.icon_id} name={p.name} className="size-16" />
      <div className="min-w-0">
        <h3 className="truncate font-medium group-hover:text-brand">{p.name}</h3>
        <p className="truncate text-sm text-mute">{p.publisher} {p.verified && <Verified />}</p>
        <p className="truncate text-xs text-mute"><Meta p={p} />{p.downloads ? ` · ${p.downloads} download${p.downloads === 1 ? "" : "s"}` : ""}</p>
      </div>
    </Link>
  );
}
export const Grid = ({ items }: { items: Card[] }) => (
  <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
);
/** Square tile for swipeable rows. */
export function Tile({ p }: { p: Card }) {
  return (
    <Link href={`/p/${p.slug}`} className="group w-24 sm:w-32">
      <Icon id={p.icon_id} name={p.name} className="size-24 sm:size-32" />
      <h3 className="mt-2 line-clamp-2 text-sm leading-tight group-hover:text-brand">{p.name}</h3>
      <p className="mt-0.5 truncate text-xs text-mute"><Meta p={p} /></p>
    </Link>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="rounded-2xl border border-dashed border-line p-8 text-center text-mute">{children}</div>;
export function Section({ title, href, items }: { title: string; href?: string; items: Card[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">{title}</h2>{href && <Link href={href} aria-label={`See all: ${title}`} className="grid size-9 place-items-center text-mute"><Glyph name="right" className="size-6" /></Link>}</div>
      <div className="rail">{items.map((p) => <Tile key={p.id} p={p} />)}</div>
    </section>
  );
}
