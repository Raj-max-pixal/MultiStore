import { Glyph } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { cards } from "@/lib/queries";
import { Empty, Grid, Section } from "@/components/ui";
export const metadata = { title: "My library" };
export default async function Library() {
  const me = await requireUser("/library");
  const [saved, liked] = await Promise.all([
    cards("p.id in (select product_id from bookmarks where user_id=$1)", [me.id], undefined, 200),
    cards("p.id in (select product_id from product_likes where user_id=$1)", [me.id], undefined, 200),
  ]);
  return (<><h1 className="mb-5 text-3xl">My library</h1>
    {saved.length ? <Grid items={saved} /> : <Empty>Tap <Glyph name="star" /> Save on any product and it shows up here.</Empty>}
    <Section title="Liked" items={liked} /></>);
}
