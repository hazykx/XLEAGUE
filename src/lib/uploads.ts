import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");

export async function saveUpload(subdir: string, filename: string, data: Buffer) {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const dir = path.join(UPLOAD_DIR, subdir);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, safeName), data);
  return { url: `/api/files/${subdir}/${safeName}`, relPath: `${subdir}/${safeName}` };
}

export async function deleteUpload(url: string | null | undefined) {
  if (!url || !url.startsWith("/api/files/")) return;
  const rel = url.replace("/api/files/", "");
  const full = path.join(UPLOAD_DIR, rel);
  if (!full.startsWith(UPLOAD_DIR)) return;
  await unlink(full).catch(() => {});
}

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};
