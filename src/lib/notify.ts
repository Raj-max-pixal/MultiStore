import { q } from "./db";
export const notify = (userId: string, message: string, href: string) =>
  q("insert into notifications (user_id,message,href) values ($1,$2,$3)", [userId, message, href]);
/** Followers of the publisher, plus (for updates) everyone who saved the product. */
export const notifyFollowers = (publisherId: string, message: string, href: string, productId: string | null = null) =>
  q(`insert into notifications (user_id,message,href)
     select id,$2,$3 from (select follower_id id from follows where publisher_id=$1
       union select user_id from bookmarks where product_id=$4) x where id <> $1`, [publisherId, message, href, productId]);
