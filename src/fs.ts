import { randomBytes } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Writes `data` to `file` without following a symlink that already sits at
 * `file`. The data goes to a fresh, randomly named temp file in the same
 * directory (created with "wx", so it never opens an existing path), which is
 * then renamed into place. rename() replaces a symlink at the destination
 * rather than writing through it, so a link pre-planted in a shared output
 * folder can't redirect the write to some other file.
 */
export async function writeFileReplacing(
  file: string,
  data: string | Uint8Array,
  encoding?: BufferEncoding,
): Promise<void> {
  const dir = path.dirname(file);
  const tmp = path.join(dir, `.${path.basename(file)}.${randomBytes(8).toString("hex")}.tmp`);
  try {
    await writeFile(tmp, data, { encoding, flag: "wx" });
    await rename(tmp, file);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}
