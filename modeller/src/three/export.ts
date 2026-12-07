/**
 * Export the model (only the user's objects: no grid, gizmo or helpers).
 * GLB for 3D apps, game engines and the web; STL for 3D printing.
 */
import type { Material, Mesh, Object3D, Texture } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";

const MAP_KEYS = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap", "bumpMap", "clearcoatNormalMap", "clearcoatRoughnessMap", "anisotropyMap", "sheenColorMap", "sheenRoughnessMap", "transmissionMap", "thicknessMap", "specularColorMap", "specularIntensityMap", "iridescenceMap", "iridescenceThicknessMap"] as const;

/**
 * Export-safe copy of a material: the generated (DataTexture) surface-detail
 * maps can't be written to glTF, so they are dropped; colour, metalness,
 * roughness, transmission, clear-coat and sheen values are kept.
 */
export function exportMaterial(m: Material): Material {
  const c = m.clone();
  const rec = c as unknown as Record<string, Texture | null | undefined>;
  for (const k of MAP_KEYS) if (rec[k] && (rec[k] as Texture & { isDataTexture?: boolean }).isDataTexture) rec[k] = null;
  return c;
}

/** Copy of the model root containing only visible meshes, with export-safe materials. */
function exportable(root: Object3D): { copy: Object3D; dispose(): void } {
  const copy = root.clone(true);
  const drop: Object3D[] = [];
  copy.traverse((o) => {
    if (o !== copy && (!o.visible || o.userData.helper)) drop.push(o);
  });
  drop.forEach((o) => o.parent?.remove(o));
  const made = new Map<Material, Material>();
  copy.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: Material) => {
      let c = made.get(m);
      if (!c) made.set(m, (c = exportMaterial(m)));
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  copy.updateMatrixWorld(true);
  return { copy, dispose: () => made.forEach((m) => m.dispose()) };
}

export async function exportGLB(root: Object3D, timeoutMs = 20_000): Promise<Blob> {
  const { copy, dispose } = exportable(root);
  try {
    const result = await Promise.race([
      new GLTFExporter().parseAsync(copy, { binary: true, onlyVisible: true }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("GLB export timed out")), timeoutMs)),
    ]);
    return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
  } finally {
    dispose();
  }
}

export function exportSTL(root: Object3D): Blob {
  const { copy, dispose } = exportable(root);
  try {
    const data = new STLExporter().parse(copy, { binary: true }) as DataView;
    return new Blob([data.buffer as ArrayBuffer], { type: "model/stl" });
  } finally {
    dispose();
  }
}
