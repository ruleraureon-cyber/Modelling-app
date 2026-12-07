/**
 * Saving and opening files on iOS, Android and in a browser.
 * Native: write to the app cache, then open the system share sheet (Save to
 * Files, AirDrop, Drive, email...). Browser: a normal download.
 */
import { Capacitor } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** File types the claude.ai preview may save directly; anything else is zipped. */
const PREVIEW_ALLOWED = /\.(json|txt|csv|zip|png|svg|pdf)$/i;

interface PreviewDownloads {
  save(r: { filename: string; data: Blob | Uint8Array }): Promise<unknown>;
}
type ClaudeHost = { use(name: "downloads"): Promise<PreviewDownloads | null> };

/** In the claude.ai preview, saving goes through the viewer's download permission. */
async function previewDownloads(): Promise<PreviewDownloads | null> {
  const host = (globalThis as unknown as { claude?: ClaudeHost }).claude;
  if (!host?.use) return null;
  try {
    return await host.use("downloads");
  } catch {
    return null;
  }
}

export class SaveDeclined extends Error {}

export async function saveFile(name: string, blob: Blob): Promise<"shared" | "downloaded" | "zipped"> {
  const preview = await previewDownloads();
  if (preview) {
    let filename = name;
    let data: Blob | Uint8Array = blob;
    let zipped = false;
    if (!PREVIEW_ALLOWED.test(name)) {
      const { zipFiles } = await import("./zip");
      data = zipFiles([{ name, data: new Uint8Array(await blob.arrayBuffer()) }]);
      filename = `${name}.zip`;
      zipped = true;
    }
    try {
      await preview.save({ filename, data });
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === "declined") throw new SaveDeclined("declined");
      throw e;
    }
    return zipped ? "zipped" : "downloaded";
  }
  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const { uri } = await Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: Directory.Cache });
    await Share.share({ title: name, files: [uri] });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}

/** Let the user pick a file (system document picker on iOS/Android). */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}
