import { Readable } from "node:stream";
import { one } from "@/lib/db";
import { readObject } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await one<{ storage_key: string; content_type: string }>(
    "select storage_key,content_type from uploads where id::text=$1 and kind='image' and ready", [(await params).id]);
  if (!u) return new Response("Not found", { status: 404 });
  return new Response(Readable.toWeb(await readObject(u.storage_key)) as ReadableStream, {
    headers: { "Content-Type": u.content_type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
