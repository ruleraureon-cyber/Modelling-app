"use client";
/**
 * Pointer + keyboard input for the 3D viewer.
 *  - Drag (mouse, pen, touch) to rotate. `touch-action: pan-y` on the surface
 *    keeps vertical swipes scrolling the page on phones.
 *  - Click / tap a part to inspect it (handled by ModelSlot via raycasting).
 *  - Keyboard: arrows rotate, +/- zoom, Enter/Space inspect next part,
 *    E exploded, B blueprint, R or Escape reset.
 */
import { useEffect, type RefObject } from "react";
import { clamp } from "../core/math";
import { ORBIT_LIMITS } from "../core/store";
import type { Engine } from "../react/context";

export const KEY_HELP = [
  ["← →", "Rotate"],
  ["↑ ↓", "Tilt"],
  ["+ −", "Zoom"],
  ["Enter", "Inspect next part"],
  ["E", "Exploded view"],
  ["B", "Blueprint"],
  ["R / Esc", "Reset view"],
] as const;

export function orbitBy(engine: Engine, dAz: number, dEl: number, zoomFactor = 1): void {
  engine.store.set((s) => ({
    orbit: {
      azimuth: s.orbit.azimuth + dAz,
      elevation: clamp(s.orbit.elevation + dEl, ORBIT_LIMITS.elevation.min, ORBIT_LIMITS.elevation.max),
      zoom: clamp(s.orbit.zoom * zoomFactor, ORBIT_LIMITS.zoom.min, ORBIT_LIMITS.zoom.max),
    },
  }));
}

export function resetView(engine: Engine): void {
  engine.store.set({ orbit: { azimuth: 0, elevation: 0, zoom: 1 }, selectedPart: null });
}

export function inspectNext(engine: Engine, direction: 1 | -1 = 1): void {
  const ids = engine.exploded.list().map((p) => p.id);
  if (!ids.length) return;
  const cur = engine.store.get().selectedPart;
  const i = cur ? ids.indexOf(cur) : -1;
  engine.store.set({ selectedPart: ids[(i + direction + ids.length) % ids.length] });
}

export function handleViewerKey(engine: Engine, e: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">): boolean {
  const s = engine.store.get();
  switch (e.key) {
    case "ArrowLeft":
      orbitBy(engine, -15, 0);
      break;
    case "ArrowRight":
      orbitBy(engine, 15, 0);
      break;
    case "ArrowUp":
      orbitBy(engine, 0, 10);
      break;
    case "ArrowDown":
      orbitBy(engine, 0, -10);
      break;
    case "+":
    case "=":
      orbitBy(engine, 0, 0, 1.15);
      break;
    case "-":
    case "_":
      orbitBy(engine, 0, 0, 1 / 1.15);
      break;
    case "Enter":
    case " ":
      inspectNext(engine, e.shiftKey ? -1 : 1);
      break;
    case "e":
    case "E":
      engine.store.set({ exploded: !s.exploded });
      break;
    case "b":
    case "B":
      engine.store.set({ blueprint: !s.blueprint });
      break;
    case "r":
    case "R":
    case "Escape":
      resetView(engine);
      break;
    default:
      return false;
  }
  e.preventDefault();
  return true;
}

/** Attach drag-to-rotate and keyboard handling to the viewer element. */
export function useViewerInput(engine: Engine, ref: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let pointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let moved = 0;

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      moved = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) {
        if (!engine.frame.dragging) {
          engine.frame.dragging = true;
          el.setPointerCapture?.(e.pointerId);
        }
        // Touch: horizontal only (vertical swipes scroll the page).
        orbitBy(engine, dx * 0.35, e.pointerType === "touch" ? 0 : dy * 0.25);
      }
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      engine.frame.dragging = false;
      engine.loop.invalidate();
    };
    const key = (e: KeyboardEvent) => {
      if (e.target !== el || e.altKey || e.ctrlKey || e.metaKey) return;
      handleViewerKey(engine, e);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", key);
    };
  }, [engine, ref, enabled]);
}
