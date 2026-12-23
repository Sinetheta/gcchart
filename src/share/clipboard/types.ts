export interface ClipboardResult {
  success: boolean;
  error?: string;
}

interface ProviderBase {
  /** True only when this provider's tools/runtime are available. */
  isAvailable(): Promise<boolean>;
  /** Display name for diagnostics. */
  name: string;
}

/** Provider whose tool needs the PNG as a file on disk. */
export interface FileClipboardProvider extends ProviderBase {
  /** Copies a PNG file at `imagePath` to the system clipboard. */
  copyImage(imagePath: string): Promise<ClipboardResult>;
}

/** Provider whose tool reads the PNG bytes on stdin, so no temp file is needed. */
export interface DataClipboardProvider extends ProviderBase {
  /** Copies the given PNG bytes to the system clipboard. */
  copyImageData(png: Buffer): Promise<ClipboardResult>;
}

export type ClipboardProvider = FileClipboardProvider | DataClipboardProvider;

export const DEFAULT_TIMEOUT_MS = 3000;
