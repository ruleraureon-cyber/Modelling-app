"use client";
import { useEffect, useMemo, useState, type RefObject } from "react";
import type { Object3D } from "three";
import { ResourceTracker } from "../core/dispose";
import { createMaterialLibrary, type MaterialLibrary } from "../materials/library";
import type { PartSpec } from "../exploded/exploded-view";
import { useEngine, useEngineState } from "./context";

/** A part definition; the part's object is found by `name === id` under the model root. */
export type PartDef = Omit<PartSpec, "object">;

/**
 * Register a model's logical components with the exploded-view system. Give
 * each component's group/mesh `name={part.id}` inside `root`. Parts are
 * unregistered (transforms and materials restored) on unmount.
 * Pass `ready = false` until async pieces (GLB loads) are in place.
 */
export function useRegisterParts(root: RefObject<Object3D | null>, defs: readonly PartDef[], ready = true): void {
  const engine = useEngine();
  useEffect(() => {
    const model = root.current;
    if (!ready || !model) return;
    const ids: string[] = [];
    for (const d of defs) {
      const object = model.getObjectByName(d.id);
      if (!object) {
        console.warn(`[engine] part "${d.id}" has no object named "${d.id}"`);
        continue;
      }
      engine.exploded.register({ ...d, object });
      ids.push(d.id);
    }
    engine.parts.set((s) => ({ version: s.version + 1 }));
    return () => {
      ids.forEach((id) => engine.exploded.unregister(id));
      engine.parts.set((s) => ({ version: s.version + 1 }));
    };
    // defs are expected to be a stable (module-level or memoised) array
  }, [engine, root, defs, ready]);
}

/**
 * The PBR material library for the current tier. All materials and textures
 * are disposed when the component unmounts.
 */
export function useMaterialLibrary(): MaterialLibrary {
  const tier = useEngineState((s) => s.tier);
  // The library is created once per mount, with the tier at that moment.
  const [initialTier] = useState(tier);
  const { tracker, lib } = useMemo(() => {
    const tracker = new ResourceTracker();
    return { tracker, lib: createMaterialLibrary(tracker, initialTier) };
  }, [initialTier]);
  useEffect(() => () => tracker.dispose(), [tracker]);
  return lib;
}

/** Track imperatively created geometries etc. and dispose them on unmount. */
export function useResourceTracker(): ResourceTracker {
  const tracker = useMemo(() => new ResourceTracker(), []);
  useEffect(() => () => tracker.dispose(), [tracker]);
  return tracker;
}
