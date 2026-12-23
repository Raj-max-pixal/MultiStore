// Lets the browser upload straight to the bucket, from this site only.
import { S3Client, PutBucketCorsCommand } from "@aws-sdk/client-s3";
const e = process.env;
const origin = e.SITE_URL || e.RENDER_EXTERNAL_URL;
if (e.STORAGE_DRIVER === "s3" && origin) {
  const s3 = new S3Client({ region: e.S3_REGION, endpoint: e.S3_ENDPOINT, forcePathStyle: true,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY } });
  try {
    await s3.send(new PutBucketCorsCommand({ Bucket: e.S3_BUCKET, CORSConfiguration: { CORSRules: [
      { AllowedOrigins: [new URL(origin).origin], AllowedMethods: ["PUT", "GET"], AllowedHeaders: ["*"] }] } }));
    console.log("Storage access rule set for", origin);
  } catch (err) {
    console.error("Could not set the storage access rule:", err.name, err.message);
  }
}
