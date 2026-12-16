/**
 * PBR material library. Every material is a MeshPhysicalMaterial tuned for a
 * finish, with procedural normal/roughness maps where the finish needs them,
 * and environment reflections from the studio environment map.
 *
 * Create one library per engine; it caches textures and disposes everything
 * through the ResourceTracker it is given.
 */
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  Vector2,
  type ColorRepresentation,
} from "three";
import type { ResourceTracker } from "../core/dispose";
import { QUALITY_SETTINGS, type QualityTier } from "../core/quality";
import { brushedHeight, heightToNormal, roughnessData, weaveHeight } from "./textures";

export type MaterialKind = "metal" | "brushedMetal" | "glass" | "ceramic" | "fabric" | "plastic";

export interface MaterialOptions {
  color?: ColorRepresentation;
  roughness?: number;
  /** Texture repeat for tiled maps. */
  repeat?: number;
  /** Self-illumination (e.g. a glowing filament). */
  emissive?: ColorRepresentation;
  emissiveIntensity?: number;
}

export interface MaterialLibrary {
  create(kind: MaterialKind, options?: MaterialOptions): MeshPhysicalMaterial;
  readonly tier: QualityTier;
}

function dataTexture(data: Uint8Array, size: number, repeat: number, tracker: ResourceTracker): DataTexture {
  const tex = new DataTexture(data, size, size, RGBAFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = NoColorSpace;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tracker.track(tex);
}

export function createMaterialLibrary(tracker: ResourceTracker, tier: QualityTier): MaterialLibrary {
  const size = QUALITY_SETTINGS[tier].textureSize;
  const cache = new Map<string, Uint8Array>();
  const cached = (key: string, make: () => Uint8Array) => {
    let d = cache.get(key);
    if (!d) {
      d = make();
      cache.set(key, d);
    }
    return d;
  };

  const make = (params: ConstructorParameters<typeof MeshPhysicalMaterial>[0]) => tracker.track(new MeshPhysicalMaterial({ envMapIntensity: 1, ...params }));

  return {
    tier,
    create(kind, o = {}) {
      const mat = createKind(kind, o);
      if (o.emissive !== undefined) {
        mat.emissive.set(o.emissive);
        mat.emissiveIntensity = o.emissiveIntensity ?? 1;
      }
      return mat;
    },
  };

  function createKind(kind: MaterialKind, o: MaterialOptions): MeshPhysicalMaterial {
      const repeat = o.repeat ?? 2;
      switch (kind) {
        case "metal":
          return make({
            color: new Color(o.color ?? "#c9ccd1"),
            metalness: 1,
            roughness: o.roughness ?? 0.22,
            roughnessMap: dataTexture(cached("smudge", () => roughnessData(size, 0.6, 0.25)), size, repeat, tracker),
          });
        case "brushedMetal":
          return make({
            color: new Color(o.color ?? "#b8bcc2"),
            metalness: 1,
            roughness: o.roughness ?? 0.35,
            normalMap: dataTexture(cached("brushed", () => heightToNormal(brushedHeight(size), size, 1.2)), size, repeat, tracker),
            normalScale: new Vector2(0.35, 0.35),
            // Anisotropic highlights stretch along the brushing direction.
            anisotropy: 0.6,
          });
        case "glass": {
          const transmission = QUALITY_SETTINGS[tier].transmission;
          return make(
            transmission
              ? {
                  color: new Color(o.color ?? "#ffffff"),
                  metalness: 0,
                  roughness: o.roughness ?? 0.04,
                  transmission: 1,
                  thickness: 0.4,
                  ior: 1.5,
                  attenuationColor: new Color("#dfe9ef"),
                  attenuationDistance: 2,
                  specularIntensity: 1,
                }
              : {
                  // Low tier: cheap transparency + reflections instead of refraction.
                  color: new Color(o.color ?? "#dfe9ef"),
                  metalness: 0,
                  roughness: o.roughness ?? 0.05,
                  transparent: true,
                  opacity: 0.35,
                  depthWrite: false,
                },
          );
        }
        case "ceramic":
          return make({
            color: new Color(o.color ?? "#f2efe9"),
            metalness: 0,
            roughness: o.roughness ?? 0.45,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            roughnessMap: dataTexture(cached("ceramic", () => roughnessData(size, 0.5, 0.12, 21)), size, repeat, tracker),
          });
        case "fabric":
          return make({
            color: new Color(o.color ?? "#3a3d42"),
            metalness: 0,
            roughness: o.roughness ?? 0.95,
            sheen: 1,
            sheenRoughness: 0.6,
            sheenColor: new Color("#8a8f96"),
            normalMap: dataTexture(cached("weave", () => heightToNormal(weaveHeight(size, 16), size, 3)), size, o.repeat ?? 6, tracker),
            normalScale: new Vector2(0.8, 0.8),
          });
        case "plastic":
        default:
          return make({ color: new Color(o.color ?? "#20242a"), metalness: 0, roughness: o.roughness ?? 0.5 });
      }
  }
}
