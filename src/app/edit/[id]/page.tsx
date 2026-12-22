import Link from "next/link";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { categories } from "@/lib/queries";
import { ProductForm } from "@/components/product-form";
import { ActionForm } from "@/components/forms";
import { Upload } from "@/components/upload";
import { addVersion, deleteProduct } from "@/app/actions/products";

export const metadata = { title: "Edit product" };
export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser("/dashboard");
  const p = await one<any>("select *, coalesce(release_date::text,'') release_date from products where id::text=$1 and owner_id=$2", [(await params).id, me.id]);
  if (!p) notFound();
  const shots = await q<{ upload_id: string }>("select upload_id from product_media where product_id=$1 order by position", [p.id]);
  const { search, created_at, updated_at, ...rest } = p;
  const id = <input type="hidden" name="id" value={p.id} />;
  return (<div className="mx-auto max-w-2xl space-y-6">
    <h1 className="text-3xl">Edit {p.name}</h1>
    <p className="text-sm text-mute"><Link href={`/p/${p.slug}`} className="text-brand">View page</Link> · Status: {p.status}{p.moderation_note && ` — ${p.moderation_note}`}</p>
    <ProductForm categories={await categories()} developer={me.display_name} maxMb={Number(process.env.MAX_FILE_MB || 50)} initial={{ ...rest, screenshots: shots.map((s) => s.upload_id) }} />
    <section className="panel"><h2 className="mb-3 text-xl">Publish a new version</h2>
      <ActionForm action={addVersion} submit="Publish version">{id}
        <label className="label">Version<input name="version" required maxLength={30} className="input mt-1" /></label>
        <label className="label">What&apos;s new<textarea name="changelog" maxLength={2000} rows={3} className="input mt-1" /></label>
        <Upload name="upload_id" label="File" kind="file" />
        <label className="label">Or download link<input name="external_url" type="url" placeholder="https://" className="input mt-1" /></label>
      </ActionForm></section>
    <section className="panel border-red-500/40"><h2 className="mb-2 text-xl">Delete product</h2>
      <p className="mb-3 text-sm text-mute">Removes the page, files, reviews and statistics. This cannot be undone.</p>
      <ActionForm action={deleteProduct} submit="Delete permanently">{id}<label className="label">Type “{p.name}” to confirm<input name="confirm" className="input mt-1" autoComplete="off" /></label></ActionForm></section>
  </div>);
}
