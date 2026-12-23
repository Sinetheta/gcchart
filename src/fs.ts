import { randomBytes } from "node:crypto";
import { lstat, open, rename, unlink } from "node:fs/promises";
import path from "node:path";

/**
 * Writes `data` to `file` without following a symlink that already sits at
 * `file`. The data goes to a fresh, randomly named temp file in the same
 * directory (created with "wx", so it never opens an existing path), which is
 * then renamed into place. rename() replaces a symlink at the destination
 * rather than writing through it, so a link pre-planted in a shared output
 * folder can't redirect the write to some other file.
 *
 * If the destination is already a regular file, its permission bits carry
 * over to the replacement, matching what a plain writeFile would leave. The
 * temp file is created with those bits (or the usual 0o666 minus umask for a
 * new file), so it is never more open than the result while data is written.
 */
export async function writeFileReplacing(
  file: string,
  data: string | Uint8Array,
  encoding?: BufferEncoding,
): Promise<void> {
  const dir = path.dirname(file);
  const tmp = path.join(dir, `.${path.basename(file)}.${randomBytes(8).toString("hex")}.tmp`);
  const existingMode = await regularFileMode(file);
  try {
    // Write and chmod through the handle opened by the exclusive create, never
    // by path again: if someone swaps the temp path for a symlink, a path-based
    // chmod would follow it and change some other file's permissions.
    const fh = await open(tmp, "wx", existingMode ?? 0o666);
    try {
      await fh.writeFile(data, { encoding });
      // umask may have narrowed the creation mode; restore the exact old bits.
      if (existingMode !== undefined) await fh.chmod(existingMode);
    } finally {
      await fh.close();
    }
    await rename(tmp, file);
  } catch (err) {
    await unlink(tmp).catch(() => {});
    throw err;
  }
}

/** Permission bits of `file` if it is a regular file (lstat: a symlink is not
 *  followed, so its target's mode is never copied), otherwise undefined. */
async function regularFileMode(file: string): Promise<number | undefined> {
  try {
    const st = await lstat(file);
    return st.isFile() ? st.mode & 0o777 : undefined;
  } catch {
    return undefined;
  }
}
