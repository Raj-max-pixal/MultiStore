import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { one, q } from "@/lib/db";
import { currentUser, rateLimit } from "@/lib/auth";
import { extOf, FILE_EXT, IMAGE_EXT, IMAGE_MAX } from "@/lib/filetypes";
import { removeObject, uploadTarget } from "@/lib/storage";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const me = await currentUser();
  if (!me) return fail("Sign in to upload.", 401);
  const { filename, size, kind } = await req.json().catch(() => ({}));
  if (typeof filename !== "string" || !Number.isInteger(size) || size <= 0 || (kind !== "image" && kind !== "file")) return fail("Bad request.");
  const ext = extOf(filename);
  if (!(kind === "image" ? IMAGE_EXT : FILE_EXT).includes(ext)) return fail(`.${ext} files aren't allowed here.`);
  const max = kind === "image" ? IMAGE_MAX : Number(process.env.MAX_FILE_MB || 50) * 1024 * 1024;
  if (size > max) return fail(`Too large. The limit is ${Math.round(max / 1048576)} MB; use an external link for bigger files.`);
  if (!(await rateLimit(`upload:${me.id}`, 60, 3600))) return fail("Too many uploads. Try again later.", 429);

  // Abandoned uploads are cleared so they don't use up anyone's quota.
  for (const s of await q<{ storage_key: string }>("delete from uploads where user_id=$1 and not ready and created_at < now()-interval '1 hour' returning storage_key", [me.id]))
    await removeObject(s.storage_key).catch(() => {});
  const used = await one<{ n: string }>("select coalesce(sum(size),0) n from uploads where user_id=$1", [me.id]);
  const quota = Number(process.env.USER_QUOTA_MB || 500);
  if (Number(used!.n) + size > quota * 1048576) return fail(`You've reached your ${quota} MB storage limit.`);

  const id = randomUUID(), key = `tmp/${id}`;
  await q("insert into uploads (id,user_id,kind,storage_key,filename,size) values ($1,$2,$3,$4,$5,$6)",
    [id, me.id, kind, key, filename.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(-120), size]);
  return NextResponse.json({ id, url: await uploadTarget(id, key, size) });
}
