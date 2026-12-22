import { Readable } from "node:stream";
import { one, q } from "@/lib/db";
import { currentUser, rateLimit, clientIp, visitorId } from "@/lib/auth";
import { isS3, readObject, signedDownload } from "@/lib/storage";
import { safeUrl } from "@/lib/validate";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const v = await one<{ product_id: string; owner_id: string; live: boolean; external_url: string; storage_key: string | null; filename: string; size: string }>(
    `select v.product_id, p.owner_id, (v.status='approved' and p.status='approved' and not o.suspended) live, v.external_url, u.storage_key, u.filename, u.size
     from product_versions v join products p on p.id=v.product_id join users o on o.id=p.owner_id left join uploads u on u.id=v.upload_id
     where v.id::text=$1`, [(await params).id]);
  const me = await currentUser();
  if (!v || (!v.live && me?.role !== "admin" && me?.id !== v.owner_id)) return new Response("Not found", { status: 404 });
  if (!(await rateLimit(`dl:${await clientIp()}`, 60, 600))) return new Response("Too many downloads. Try again shortly.", { status: 429 });
  const count = () => v.live && me?.id !== v.owner_id
    ? visitorId().then((who) => q("insert into download_events (product_id,visitor) values ($1,$2) on conflict do nothing", [v.product_id, who]))
    : Promise.resolve();
  if (v.storage_key) {
    await count();
    if (isS3()) return Response.redirect(await signedDownload(v.storage_key, v.filename), 302);
    return new Response(Readable.toWeb(await readObject(v.storage_key)) as ReadableStream, {
      headers: { "Content-Type": "application/octet-stream", "Content-Length": String(v.size), "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(v.filename)}` },
    });
  }
  if (v.external_url && safeUrl(v.external_url)) {
    await count();
    return Response.redirect(v.external_url, 302);
  }
  return new Response("This version has no download.", { status: 404 });
}
