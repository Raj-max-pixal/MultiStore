import { requireUser } from "@/lib/auth";
import { categories } from "@/lib/queries";
import { ProductForm } from "@/components/product-form";
export const metadata = { title: "Publish" };
export default async function Publish() {
  const me = await requireUser("/publish");
  return (<div className="mx-auto max-w-2xl"><h1 className="mb-4 text-3xl">Publish your product — free</h1>
    <ProductForm categories={await categories()} developer={me.display_name} maxMb={Number(process.env.MAX_FILE_MB || 50)} /></div>);
}
