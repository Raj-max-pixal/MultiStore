import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { contentMatches, extOf, imageType } from "@/lib/filetypes";
import { inspectObject, isS3, localPath, moveObject, objectSize, removeObject } from "@/lib/storage";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
type Ctx = { params: Promise<{ id: string }> };
type Row = { id: string; kind: string; storage_key: string; filename: string; size: string };
async function pending({ params }: Ctx) {
  const me = await currentUser();
  if (!me) return null;
  return one<Row>("select id,kind,storage_key,filename,size from uploads where id::text=$1 and user_id=$2 and not ready", [(await params).id, me.id]);
}

/** Local storage only: receive the bytes. */
export async function PUT(req: Request, ctx: Ctx) {
  const u = await pending(ctx);
  if (!u || isS3() || !req.body) return fail("Upload not found.", 404);
  let seen = 0;
  const limit = new Transform({ transform(chunk, _e, cb) { seen += chunk.length; cb(seen > Number(u.size) ? new Error("too big") : null, chunk); } });
  await mkdir(dirname(localPath(u.storage_key)), { recursive: true });
  try {
    await pipeline(Readable.fromWeb(req.body as never), limit, createWriteStream(localPath(u.storage_key)));
  } catch {
    await removeObject(u.storage_key);
    return fail("Upload failed.");
  }
  return NextResponse.json({ ok: true });
}

/** Verify what actually arrived before anyone can use it. */
export async function POST(_req: Request, ctx: Ctx) {
  const u = await pending(ctx);
  if (!u) return fail("Upload not found.", 404);
  const reject = async (msg: string, key = u.storage_key) => {
    await removeObject(key).catch(() => {});
    await q("delete from uploads where id=$1", [u.id]);
    return fail(msg);
  };
  const key = `${u.kind}/${u.id}`;
  try {
    if ((await objectSize(u.storage_key)) !== Number(u.size)) return reject("The upload was incomplete.");
    await moveObject(u.storage_key, key);
  } catch {
    return reject("The upload didn't arrive. Try again.");
  }
  const { head, sha256 } = await inspectObject(key);
  const type = u.kind === "image" ? imageType(head) : "application/octet-stream";
  if (!type || (u.kind === "file" && !contentMatches(extOf(u.filename), head)))
    return reject("The file's contents don't match its extension.", key);
  await q("update uploads set ready=true, storage_key=$2, sha256=$3, content_type=$4 where id=$1", [u.id, key, sha256, type]);
  return NextResponse.json({ id: u.id, filename: u.filename, size: Number(u.size), sha256 });
}
