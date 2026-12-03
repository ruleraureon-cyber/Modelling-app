// Copies the Draco decoder from the three package to public/draco/ so the GLB
// loader can decode Draco-compressed models from our own origin (no CDN).
// Runs automatically after `npm install` (postinstall).
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/three/examples/jsm/libs/draco/gltf");
const dest = join(root, "public/draco");
if (!existsSync(src)) {
  console.warn("[copy-decoders] three's Draco decoder not found; skipping.");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
for (const f of ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]) cpSync(join(src, f), join(dest, f));
console.log("[copy-decoders] Draco decoder copied to public/draco/");
