// Optimise a GLB for the web: dedupe, weld, prune, resample animations, then
// meshopt compression (geometry quantised + compressed). Textures are left as
// they are; convert them to WebP/KTX2 with the gltf-transform CLI if needed.
//
//   npm run optimise:glb -- input.glb public/models/output.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("Usage: npm run optimise:glb -- <input.glb> <output.glb>");
  process.exit(1);
}
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(input);
await doc.transform(dedup(), weld(), prune(), resample(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(output, doc);
const kb = (f) => (statSync(f).size / 1024).toFixed(1) + " KB";
console.log(`${input} (${kb(input)}) -> ${output} (${kb(output)})`);
