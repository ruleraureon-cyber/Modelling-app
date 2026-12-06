/**
 * Export the model (only the user's objects: no grid, gizmo or helpers).
 * GLB for 3D apps, game engines and the web; STL for 3D printing.
 */
import type { Object3D } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";

/** Copy of the model root containing only visible meshes. */
function exportable(root: Object3D): Object3D {
  const copy = root.clone(true);
  const drop: Object3D[] = [];
  copy.traverse((o) => {
    if (o !== copy && (!o.visible || o.userData.helper)) drop.push(o);
  });
  drop.forEach((o) => o.parent?.remove(o));
  copy.updateMatrixWorld(true);
  return copy;
}

export async function exportGLB(root: Object3D): Promise<Blob> {
  const result = await new GLTFExporter().parseAsync(exportable(root), { binary: true, onlyVisible: true });
  return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
}

export function exportSTL(root: Object3D): Blob {
  const data = new STLExporter().parse(exportable(root), { binary: true }) as DataView;
  return new Blob([data.buffer as ArrayBuffer], { type: "model/stl" });
}
