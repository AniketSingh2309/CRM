import path from "node:path";
import fs from "node:fs";

/** Root folder for chat attachments, outside /public (served only via an auth'd route). */
export function dmStorageDir(): string {
  const dir = path.join(process.cwd(), "storage", "dm");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Absolute path for a stored attachment key. Guards against path traversal. */
export function dmFilePath(key: string): string {
  const dir = dmStorageDir();
  const full = path.join(dir, path.basename(key)); // basename strips any ../ segments
  if (path.dirname(full) !== dir) throw new Error("invalid key");
  return full;
}

export const DM_MAX_BYTES = 1024 * 1024 * 1024; // 1 GiB
