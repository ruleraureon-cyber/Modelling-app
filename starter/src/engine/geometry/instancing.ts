/**
 * Instancing: draw many copies of one geometry+material in a single draw call
 * (screws, feet, studs, particles...).
 */
import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from "three";

export interface InstanceTransform {
  position: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  scale?: number | readonly [number, number, number];
}

export function instanceMatrix(t: InstanceTransform, target = new Matrix4()): Matrix4 {
  const q = new Quaternion().setFromEuler(new Euler(...(t.rotation ?? [0, 0, 0])));
  const s = t.scale === undefined ? [1, 1, 1] : typeof t.scale === "number" ? [t.scale, t.scale, t.scale] : t.scale;
  return target.compose(new Vector3(...t.position), q, new Vector3(s[0], s[1], s[2]));
}

export function createInstancedMesh(geometry: BufferGeometry, material: Material, transforms: readonly InstanceTransform[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, transforms.length);
  const m = new Matrix4();
  transforms.forEach((t, i) => mesh.setMatrixAt(i, instanceMatrix(t, m)));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** Evenly spaced points on a circle (y up), e.g. for screws around a rim. */
export function ringTransforms(count: number, radius: number, y: number, extra: Omit<InstanceTransform, "position"> = {}): InstanceTransform[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return { ...extra, position: [Math.cos(a) * radius, y, Math.sin(a) * radius] as const };
  });
}
