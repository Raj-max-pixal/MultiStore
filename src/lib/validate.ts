import { z } from "zod";
import { PLATFORMS } from "./platforms";
export const moderationOn = () => process.env.MODERATION !== "off";

/** Only absolute https/http links without embedded credentials; blocks javascript:, data: etc. */
export function safeUrl(s: string) {
  try {
    const u = new URL(s);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password;
  } catch { return false; }
}
const url = z.string().trim().max(500).refine((s) => s === "" || safeUrl(s), "Links must start with https:// or http://");
const uuid = z.union([z.literal(""), z.uuid()]);

export const productSchema = z.object({
  category: z.string().min(1, "Pick a product type"),
  name: z.string().trim().min(2, "Name needs at least 2 characters").max(80),
  summary: z.string().trim().min(10, "Short description needs at least 10 characters").max(160),
  description: z.string().trim().min(20, "Full description needs at least 20 characters").max(8000),
  tags: z.string().max(300).transform((s) => [...new Set(s.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 8)),
  platforms: z.array(z.enum(PLATFORMS)),
  developer: z.string().trim().max(80),
  requirements: z.string().trim().max(1000),
  release_date: z.union([z.literal(""), z.iso.date()]),
  website_url: url, demo_url: url, video_url: url,
  icon_id: uuid, thumbnail_id: uuid,
  screenshots: z.array(z.uuid()).max(8),
});
export const versionSchema = z.object({
  version: z.string().trim().min(1, "Version is required").max(30),
  changelog: z.string().trim().max(2000),
  upload_id: uuid,
  external_url: url,
});
