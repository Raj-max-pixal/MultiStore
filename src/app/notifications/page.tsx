import Link from "next/link";
import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { markAllRead } from "@/app/actions/social";
import { Empty } from "@/components/ui";
export const metadata = { title: "Notifications" };
export default async function Notifications() {
  const me = await requireUser("/notifications");
  const items = await q<any>("select id,message,href,read, to_char(created_at,'DD Mon, HH24:MI') date from notifications where user_id=$1 order by created_at desc limit 100", [me.id]);
  return (<div className="mx-auto max-w-2xl">
    <div className="mb-4 flex items-center justify-between"><h1 className="text-3xl">Notifications</h1><form action={markAllRead}><button className="btn-ghost">Mark all read</button></form></div>
    {!items.length && <Empty>Nothing yet. Follow creators to hear about new releases.</Empty>}
    {items.map((n) => <Link key={n.id} href={n.href} className={`panel mb-2 block ${n.read ? "text-mute" : "border-brand"}`}>{n.message}<span className="block text-xs text-mute">{n.date}</span></Link>)}
  </div>);
}
