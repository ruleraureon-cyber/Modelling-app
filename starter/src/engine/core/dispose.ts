import type { BufferGeometry, Material, Object3D, Texture } from "three";

/**
 * GPU resource disposal. Three.js never frees GPU memory by itself: every
 * geometry, material and texture created imperatively must be disposed.
 * R3F disposes objects it created from JSX; everything the engine creates in
 * code goes through a ResourceTracker so a single `dispose()` frees it all.
 */

type Disposable = { dispose(): void };

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "emissiveMap",
  "alphaMap",
  "bumpMap",
  "clearcoatNormalMap",
  "clearcoatRoughnessMap",
  "anisotropyMap",
  "transmissionMap",
  "thicknessMap",
  "envMap",
] as const;

export function disposeMaterial(material: Material, disposeTextures = true): void {
  if (disposeTextures) {
    const m = material as unknown as Record<string, Texture | null | undefined>;
    for (const key of TEXTURE_KEYS) {
      const tex = m[key];
      if (tex && typeof tex.dispose === "function") tex.dispose();
    }
  }
  material.dispose();
}

/** Dispose every geometry and material (and their textures) below `root`. */
export function disposeObject(root: Object3D, options: { textures?: boolean } = {}): void {
  const seen = new Set<unknown>();
  root.traverse((obj) => {
    const o = obj as Object3D & { geometry?: BufferGeometry; material?: Material | Material[]; dispose?: () => void };
    if (o.geometry && !seen.has(o.geometry)) {
      seen.add(o.geometry);
      o.geometry.dispose();
    }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      disposeMaterial(m, options.textures ?? true);
    }
    // InstancedMesh, Skeleton etc. expose their own dispose
    if (o !== root && typeof o.dispose === "function" && (o as { isInstancedMesh?: boolean }).isInstancedMesh) o.dispose();
  });
}

export class ResourceTracker {
  private resources = new Set<Disposable>();

  track<T extends Disposable>(resource: T): T {
    this.resources.add(resource);
    return resource;
  }

  untrack(resource: Disposable): void {
    this.resources.delete(resource);
  }

  get size(): number {
    return this.resources.size;
  }

  dispose(): void {
    for (const r of this.resources) r.dispose();
    this.resources.clear();
  }
}
