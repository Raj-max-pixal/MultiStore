import { createReadStream } from "node:fs";
import { mkdir, rename, rm, open } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { S3Client, PutObjectCommand, GetObjectCommand, CopyObjectCommand, DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const isS3 = () => process.env.STORAGE_DRIVER === "s3";
const ROOT = resolve(process.cwd(), ".data/uploads");
export const localPath = (key: string) => {
  const p = join(ROOT, key);
  if (!p.startsWith(ROOT + "/")) throw new Error("bad key");
  return p;
};
let client: S3Client;
const s3 = () => (client ??= new S3Client({
  region: process.env.S3_REGION || "auto",
  endpoint: process.env.S3_ENDPOINT || undefined,
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
}));
const Bucket = () => process.env.S3_BUCKET!;

/** Where the browser should PUT the bytes. The S3 signature fixes the exact size. */
export async function uploadTarget(id: string, key: string, size: number) {
  if (!isS3()) return `/api/upload/${id}`;
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentLength: size }), {
    expiresIn: 900, signableHeaders: new Set(["content-length"]),
  });
}
export async function objectSize(key: string) {
  if (isS3()) return (await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }))).ContentLength ?? 0;
  const f = await open(localPath(key));
  try { return (await f.stat()).size; } finally { await f.close(); }
}
/** Move out of the client-writable key, so a still-valid upload link can't swap a checked file. */
export async function moveObject(from: string, to: string) {
  if (isS3()) {
    await s3().send(new CopyObjectCommand({ Bucket: Bucket(), CopySource: `${Bucket()}/${from}`, Key: to }));
    await removeObject(from);
  } else {
    await mkdir(dirname(localPath(to)), { recursive: true });
    await rename(localPath(from), localPath(to));
  }
}
export async function removeObject(key: string) {
  if (isS3()) await s3().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: key }));
  else await rm(localPath(key), { force: true });
}
export async function readObject(key: string): Promise<Readable> {
  if (!isS3()) return createReadStream(localPath(key));
  return (await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key }))).Body as Readable;
}
export async function inspectObject(key: string) {
  const hash = createHash("sha256");
  let head = Buffer.alloc(0);
  for await (const chunk of await readObject(key)) {
    if (head.length < 16) head = Buffer.concat([head, chunk]).subarray(0, 16);
    hash.update(chunk);
  }
  return { head, sha256: hash.digest("hex") };
}
export function signedDownload(key: string, filename: string) {
  return getSignedUrl(s3(), new GetObjectCommand({
    Bucket: Bucket(), Key: key,
    ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    ResponseContentType: "application/octet-stream",
  }), { expiresIn: 120 });
}
