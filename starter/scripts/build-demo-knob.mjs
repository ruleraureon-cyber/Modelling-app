// Builds public/demo/knob.glb: a knurled knob modelled with three.js geometry,
// written as glTF and meshopt-compressed — the demo's proof that the optimised
// GLB loader works. Re-run with `npm run demo:assets`.
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { mkdirSync } from "node:fs";
import { LatheGeometry, Vector2 } from "three";

const profile = [];
for (let i = 0; i <= 24; i++) {
  const y = (i / 24) * 0.16;
  profile.push(new Vector2(0.08 + 0.004 * Math.sin((i / 24) * Math.PI), y));
}
profile.unshift(new Vector2(0, 0));
profile.push(new Vector2(0.07, 0.17), new Vector2(0, 0.17));
const geo = new LatheGeometry(profile, 96);
// Knurling: push vertices in and out around the circumference.
const pos = geo.getAttribute("position");
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i);
  const z = pos.getZ(i);
  const r = Math.hypot(x, z);
  if (r < 0.075) continue;
  const a = Math.atan2(z, x);
  const k = 1 + 0.035 * Math.sign(Math.sin(a * 24));
  pos.setXYZ(i, x * k, pos.getY(i), z * k);
}
geo.computeVertexNormals();

const doc = new Document();
const buffer = doc.createBuffer();
const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer);
const prim = doc
  .createPrimitive()
  .setAttribute("POSITION", acc(new Float32Array(geo.getAttribute("position").array), "VEC3"))
  .setAttribute("NORMAL", acc(new Float32Array(geo.getAttribute("normal").array), "VEC3"))
  .setIndices(acc(new Uint32Array(geo.getIndex().array), "SCALAR"))
  .setMaterial(doc.createMaterial("knob").setMetallicFactor(1).setRoughnessFactor(0.35));
const mesh = doc.createMesh("knob").addPrimitive(prim);
doc.createScene("demo").addChild(doc.createNode("knob").setMesh(mesh));

await MeshoptEncoder.ready;
doc.createExtension(EXTMeshoptCompression).setRequired(true);
doc.createExtension(KHRMeshQuantization).setRequired(true);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
mkdirSync("public/demo", { recursive: true });
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await io.write("public/demo/knob.glb", doc);
console.log(`knob.glb written (${geo.getAttribute("position").count} vertices, meshopt-compressed)`);
