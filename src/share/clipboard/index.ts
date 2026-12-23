import { tmpdir } from "node:os";
import path from "node:path";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { macOSProvider } from "./macos.js";
import { linuxProvider } from "./linux.js";
import { windowsProvider } from "./windows.js";
import type { ClipboardProvider, ClipboardResult } from "./types.js";

export type { ClipboardResult };

/** Order matters: WSL is detected by both Linux and Windows; Windows wins so
 *  the image lands on the host clipboard rather than the X server inside WSL. */
const PROVIDERS: ClipboardProvider[] = [windowsProvider, macOSProvider, linuxProvider];

async function pickProvider(): Promise<ClipboardProvider | null> {
  for (const p of PROVIDERS) {
    if (await p.isAvailable()) return p;
  }
  return null;
}

/**
 * Copies a PNG buffer to the system clipboard so it can be pasted into the
 * X (Twitter) post composer (or anywhere else) with Ctrl+V / Cmd+V.
 *
 * Providers that read stdin (Linux) get the bytes directly. The others
 * (macOS osascript, Windows PowerShell) need a file, which is written inside a
 * fresh private directory from mkdtemp, never at a predictable path in the
 * shared temp dir, so another local user can't pre-plant a symlink there or
 * swap the image before the clipboard tool reads it.
 */
export async function copyPngToClipboard(png: Buffer, filename: string): Promise<ClipboardResult> {
  const provider = await pickProvider();
  if (!provider) {
    return { success: false, error: noProviderError() };
  }

  if ("copyImageData" in provider) {
    return provider.copyImageData(png);
  }

  const tmpDir = await mkdtemp(path.join(tmpdir(), "gcchart-"));
  try {
    const tempPath = path.join(tmpDir, path.basename(filename));
    await writeFile(tempPath, png, { flag: "wx" });
    return await provider.copyImage(tempPath);
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function noProviderError(): string {
  if (process.platform === "linux") {
    return "No clipboard tool found. Install wl-clipboard (Wayland) or xclip/xsel (X11).";
  }
  return `Clipboard not supported on platform: ${process.platform}`;
}
