import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Mesh } from "three";
import { describe, expect, it } from "vitest";
import { parseGLB } from "@/engine/loaders/gltf";

describe("optimised GLB loader", () => {
  it("decodes the demo's meshopt-compressed GLB (EXT_meshopt_compression + quantisation)", async () => {
    const file = readFileSync(join(__dirname, "../../public/demo/knob.glb"));
    const json = file.toString("utf8", 20, 20 + file.readUInt32LE(12));
    expect(json).toContain("EXT_meshopt_compression");
    const gltf = await parseGLB(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const meshes: Mesh[] = [];
    gltf.scene.traverse((o) => (o as Mesh).isMesh && meshes.push(o as Mesh));
    expect(meshes).toHaveLength(1);
    expect(meshes[0].geometry.getAttribute("position").count).toBe(2716);
  });
});
