"use client";
/**
 * Wraps the project's model: measures its bounds for framing, maps clicks and
 * hovers to registered parts (click to inspect), and disposes on unmount.
 */
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import { Box3, Sphere, type Group } from "three";
import { useEngine, usePartsVersion, type EngineBounds } from "./context";

/** Pointer travel (px) above which a press counts as a drag, not a click. */
const CLICK_TOLERANCE = 6;

export function ModelSlot({ children }: { children: ReactNode }) {
  const engine = useEngine();
  const group = useRef<Group>(null);
  const version = usePartsVersion();

  // Measure the assembled model whenever parts change (incl. async GLB parts).
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    const progress = engine.exploded.progress;
    const measure = (p: number): EngineBounds | null => {
      engine.exploded.setProgress(p);
      g.updateWorldMatrix(true, true);
      const box = new Box3().setFromObject(g);
      if (box.isEmpty()) return null;
      const sphere = box.getBoundingSphere(new Sphere());
      return { center: sphere.center.toArray() as [number, number, number], radius: sphere.radius };
    };
    const bounds = measure(0);
    const explodedBounds = measure(1);
    if (bounds) engine.setFrame({ bounds, explodedBounds: explodedBounds ?? bounds });
    engine.exploded.setProgress(progress);
  }, [engine, version]);

  const partFrom = (e: ThreeEvent<PointerEvent | MouseEvent>) => engine.exploded.partOf(e.object);

  return (
    <group
      ref={group}
      onClick={(e) => {
        if (e.delta > CLICK_TOLERANCE) return;
        const id = partFrom(e);
        if (!id) return;
        e.stopPropagation();
        const cur = engine.store.get().selectedPart;
        engine.store.set({ selectedPart: cur === id ? null : id });
      }}
      onPointerOver={(e) => {
        const id = partFrom(e);
        if (!id) return;
        e.stopPropagation();
        engine.store.set({ hoveredPart: id });
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        engine.store.set({ hoveredPart: null });
        document.body.style.cursor = "";
      }}
    >
      {children}
    </group>
  );
}
