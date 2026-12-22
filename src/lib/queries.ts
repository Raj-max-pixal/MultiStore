import { q } from "./db";
export type Card = { id: string; slug: string; name: string; summary: string; category: string; icon_id: string | null; thumbnail_id: string | null;
  publisher: string; handle: string; verified: boolean; rating: number; reviews: number; downloads: number; featured: boolean; status: string };

export const CARD = `p.id,p.slug,p.name,p.summary,p.category,p.icon_id,p.thumbnail_id,p.featured,p.status,u.display_name publisher,u.handle,u.verified,
 coalesce((select round(avg(rating),1) from reviews r where r.product_id=p.id),0)::float rating,
 (select count(*) from reviews r where r.product_id=p.id)::int reviews,
 (select count(*) from download_events d where d.product_id=p.id)::int downloads`;
export const TRENDING = `(select count(*) from product_views v where v.product_id=p.id and v.day > current_date-7)
 + 5*(select count(*) from download_events d where d.product_id=p.id and d.day > current_date-7)
 + 8*(select count(*) from product_likes l where l.product_id=p.id and l.created_at > now()-interval '7 days')`;
export const SORTS = { new: "p.created_at desc", trending: `${TRENDING} desc, p.created_at desc`,
  rating: "rating desc, reviews desc, p.created_at desc", downloads: "downloads desc, p.created_at desc" };

/** `where` and `order` must be trusted SQL; user values go in params. */
export function cards(where = "true", params: unknown[] = [], order: string = SORTS.new, limit = 24, offset = 0) {
  return q<Card>(`select ${CARD} from products p join users u on u.id=p.owner_id
    where p.status='approved' and not u.suspended and (${where}) order by ${order} limit ${Number(limit)} offset ${Number(offset)}`, params);
}
export const categories = () => q<{ slug: string; name: string; icon: string; position: number }>("select * from categories order by position,name");
