"use client";
/**
 * Component labels for the exploded/blueprint/inspect views. HTML elements
 * positioned by projecting each part's anchor on the shared clock (direct DOM
 * writes, no React re-render per frame). Decorative for screen readers: the
 * same information is in the viewer controls' parts list.
 */
import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { ClockPriority } from "../core/clock";
import { useEngine, usePartsVersion } from "../react/context";

export function PartLabels() {
  const engine = useEngine();
  const version = usePartsVersion();
  const container = useRef<HTMLDivElement>(null);
  const parts = engine.exploded.list();

  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const v = new Vector3();
    return engine.clock.subscribe(() => {
      const { camera, viewport, exploded: amount } = engine.frame;
      const s = engine.store.get();
      // On narrow screens labelling every part collides; label only the inspected one.
      const showAll = (amount > 0.5 || engine.exploded.blueprint) && viewport.width >= 640;
      for (const el of Array.from(root.children) as HTMLElement[]) {
        const id = el.dataset.part!;
        const show = camera && (showAll || s.selectedPart === id) && engine.exploded.anchor(id, v);
        if (!show || !camera) {
          el.style.opacity = "0";
          continue;
        }
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * viewport.width;
        const y = (-v.y * 0.5 + 0.5) * viewport.height;
        el.style.opacity = v.z < 1 ? "1" : "0";
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        el.toggleAttribute("data-active", s.selectedPart === id || s.hoveredPart === id);
      }
    }, ClockPriority.overlay);
  }, [engine, version]);

  return (
    <div ref={container} className="engine-labels" aria-hidden="true">
      {parts.map((p) => (
        <span key={p.id} data-part={p.id} className="engine-label">
          {p.label}
        </span>
      ))}
    </div>
  );
}
