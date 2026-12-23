// One-time import of the owner's GitHub projects. Runs only while IMPORT_PROFILE_EMAIL is set;
// remove the variable afterwards so deleted listings don't come back.
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const e = process.env;
const email = e.IMPORT_PROFILE_EMAIL?.trim().toLowerCase();
const types = { "89504e47": "image/png", ffd8ff: "image/jpeg" };

async function store(key, bytes, type) {
  if (e.STORAGE_DRIVER !== "s3") {
    const path = join(process.cwd(), ".data/uploads", key);
    await mkdir(dirname(path), { recursive: true });
    return writeFile(path, bytes);
  }
  const s3 = new S3Client({ region: e.S3_REGION, endpoint: e.S3_ENDPOINT, forcePathStyle: true,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY } });
  await s3.send(new PutObjectCommand({ Bucket: e.S3_BUCKET, Key: key, Body: bytes, ContentType: type }));
}

async function upload(db, userId, filename, bytes, type) {
  const id = randomUUID(), key = `image/${id}`;
  await store(key, bytes, type);
  await db.query(`insert into uploads (id,user_id,kind,storage_key,filename,size,content_type,sha256,ready)
    values ($1,$2,'image',$3,$4,$5,$6,$7,true)`, [id, userId, key, filename, bytes.length, type, createHash("sha256").update(bytes).digest("hex")]);
  return id;
}

// Icons and screenshots shipped in scripts/media/<slug>/. Only fills what a listing is missing.
async function addMedia(db, userId) {
  const featured = ["maxie", "rebound", "greyveyard", "lumi", "firewatchai", "clearweather"];
  const rows = (await db.query(`select id,slug,category,icon_id,thumbnail_id,
    exists(select 1 from product_media m where m.product_id=products.id) has_shots,
    (select filename from uploads u where u.id=products.icon_id) icon_file from products where owner_id=$1`, [userId])).rows;
  let images = 0;
  for (const p of rows) {
    const file = (name) => new URL(`./media/${p.slug}/${name}`, import.meta.url);
    const add = async (name, as = name) => { images++; return upload(db, userId, `${p.slug}-${as}`, readFileSync(file(name)), "image/jpeg"); };
    try {
      // Later numbers are newer artwork. They replace only our own generated icons, never a project's logo or a hand upload.
      const next = ["icon3.jpg", "icon2.jpg", "icon.jpg"].find((name) => existsSync(file(name))) ?? "icon.jpg";
      const stale = next !== "icon.jpg" && ["icon.jpg", "brand.jpg", "icon2.jpg"]
        .some((old) => old !== next && p.icon_file === `${p.slug}-${old}`);
      if ((!p.icon_id || stale) && existsSync(file(next))) await db.query("update products set icon_id=$2 where id=$1", [p.id, await add(next)]);
      if (!p.has_shots) {
        for (let i = 1; existsSync(file(`${i}.jpg`)); i++) {
          const id = await add(`${i}.jpg`);
          await db.query("insert into product_media (product_id,upload_id,position) values ($1,$2,$3)", [p.id, id, i]);
          if (i === 1 && !p.thumbnail_id) await db.query("update products set thumbnail_id=$2 where id=$1", [p.id, id]);
        }
      }
      if (p.category === "videos") await db.query("update products set thumbnail_id=icon_id where id=$1 and thumbnail_id is null", [p.id]);
      if (featured.includes(p.slug)) await db.query("update products set featured=true where id=$1", [p.id]);
    } catch (err) {
      console.error("Images skipped for", p.slug, err.message);
    }
  }
  console.log(`Images added: ${images}.`);
}

async function run(db) {
  const owner = (await db.query("select id, display_name from users where email=$1", [email])).rows[0];
  if (!owner) return console.log("Import skipped: no account with that email yet.");
  let added = 0, logos = 0;
  for (const [n, p] of JSON.parse(readFileSync(new URL("./profile-projects.json", import.meta.url), "utf8")).entries()) {
    const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const description = p.summary + (p.repo ? `\n\nSource code: ${p.repo}` : "");
    await db.query("begin");
    const made = (await db.query(
      `insert into products (owner_id,slug,category,name,summary,description,platforms,developer,website_url,status,created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'approved', now() - $10 * interval '1 second') on conflict (slug) do nothing returning id`,
      [owner.id, slug, p.category, p.name, p.summary, description, p.platforms, owner.display_name, p.live || "", n])).rows[0];
    if (made) {
      added++;
      // The last version listed is the newest, which the Download button uses.
      for (const [i, v] of p.versions.entries())
        await db.query(`insert into product_versions (product_id,version,external_url,status,created_at)
          values ($1,$2,$3,'approved', now() + $4 * interval '1 second')`, [made.id, v.version, v.url, i]);
    }
    if (p.video) await db.query("update products set video_url=$3 where slug=$1 and owner_id=$2 and coalesce(video_url,'')=''", [slug, owner.id, p.video]);
    await db.query("commit");
    if (!p.logo) continue;
    const row = (await db.query("select id from products where slug=$1 and owner_id=$2 and icon_id is null", [slug, owner.id])).rows[0];
    if (!row) continue;
    try {
      const res = await fetch(p.logo, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      const hex = bytes.subarray(0, 4).toString("hex");
      const type = types[hex] ?? types[hex.slice(0, 6)];
      if (!type || bytes.length > 5 * 1024 * 1024) throw new Error("not a usable image");
      const id = await upload(db, owner.id, `${slug}-logo`, bytes, type);
      await db.query("update products set icon_id=$2 where id=$1", [row.id, id]);
      logos++;
    } catch (err) {
      console.error("Logo skipped for", p.name, err.message);
    }
  }
  await addMedia(db, owner.id);
  console.log(`Import done: ${added} products added, ${logos} logos added.`);
}

if (email) {
  const db = new pg.Client({ connectionString: e.DATABASE_URL });
  try {
    await db.connect();
    await run(db);
  } catch (err) {
    console.error("Import failed:", err.message); // never stop the site from starting
  } finally {
    await db.end().catch(() => {});
  }
}
