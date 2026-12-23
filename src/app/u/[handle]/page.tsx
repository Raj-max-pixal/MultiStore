import { Glyph } from "@/components/icons";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { cards } from "@/lib/queries";
import { toggleFollow } from "@/app/actions/social";
import { Empty, Grid, Verified } from "@/components/ui";
import { ShareButton } from "@/components/forms";
import { safeUrl } from "@/lib/validate";

export default async function Publisher({ params }: { params: Promise<{ handle: string }> }) {
  const u = await one<any>(`select id,handle,display_name,bio,website,verified,(select count(*)::int from follows where publisher_id=users.id) followers
    from users where handle=$1 and not suspended`, [(await params).handle]);
  if (!u) notFound();
  const me = await currentUser();
  const following = me && (await one("select 1 from follows where follower_id=$1 and publisher_id=$2", [me.id, u.id]));
  const items = await cards("p.owner_id=$1", [u.id], undefined, 100);
  return (<>
    <header className="panel mb-6">
      <h1 className="text-3xl">{u.display_name} {u.verified && <Verified />}</h1>
      <p className="text-mute">@{u.handle} · {u.followers} followers · {items.length} products</p>
      {u.bio && <p className="mt-2 whitespace-pre-wrap">{u.bio}</p>}
      {u.website && safeUrl(u.website) && <a href={u.website} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-brand">{u.website}</a>}
      <div className="mt-3 flex gap-2">
        {me?.id !== u.id && <form action={toggleFollow}><input type="hidden" name="publisher" value={u.id} /><button className="btn">{following ? <><Glyph name="check" /> Following</> : "Follow"}</button></form>}
        <ShareButton title={u.display_name} />
      </div>
    </header>
    {items.length ? <Grid items={items} /> : <Empty>No published products yet.</Empty>}
  </>);
}
