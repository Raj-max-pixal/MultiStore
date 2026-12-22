export const FILE_EXT = ["apk","aab","ipa","zip","7z","tar","gz","pdf","epub","exe","msi","dmg","pkg","deb","rpm","appimage","jar","mp4","webm","mp3"];
export const IMAGE_EXT = ["png","jpg","jpeg","webp","gif"];
export const IMAGE_MAX = 5 * 1024 * 1024;
export const extOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";

const starts = (b: Buffer, hex: string, at = 0) => b.subarray(at, at + hex.length / 2).toString("hex") === hex;
export function imageType(b: Buffer): string | null {
  if (starts(b, "89504e470d0a1a0a")) return "image/png";
  if (starts(b, "ffd8ff")) return "image/jpeg";
  if (starts(b, "47494638")) return "image/gif";
  if (starts(b, "52494646") && starts(b, "57454250", 8)) return "image/webp";
  return null;
}
/** Reject files whose first bytes don't match their extension, where the format has a fixed signature. */
export function contentMatches(ext: string, b: Buffer) {
  if (["apk","aab","ipa","zip","jar","epub"].includes(ext)) return starts(b, "504b0304");
  if (ext === "pdf") return starts(b, "25504446");
  if (ext === "exe") return starts(b, "4d5a");
  if (ext === "deb") return starts(b, "213c617263683e0a");
  if (ext === "gz") return starts(b, "1f8b");
  if (ext === "7z") return starts(b, "377abcaf271c");
  return true;
}
