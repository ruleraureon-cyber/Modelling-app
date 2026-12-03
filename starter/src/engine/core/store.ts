/**
 * Tiny external store for engine UI state (no extra dependency). Read it in
 * React with `useEngineState(selector)`; read it inside clock subscribers with
 * `store.get()` (no re-render needed).
 */
import type { QualityTier } from "./quality";

export type EngineStatus = "loading" | "ready" | "fallback" | "lost";

export interface EngineState {
  status: EngineStatus;
  fallbackReason: string | null;
  /** Result of WebGL detection on this device. */
  webgl: "unknown" | "supported" | "unsupported";
  tier: QualityTier;
  /** Scroll-driven position along the cue list (0 = first cue). */
  cuePosition: number;
  /** User orbit offsets on top of the active cue (degrees / zoom factor). */
  orbit: { azimuth: number; elevation: number; zoom: number };
  exploded: boolean;
  blueprint: boolean;
  selectedPart: string | null;
  hoveredPart: string | null;
  autoRotate: boolean;
  slowMotion: boolean;
  reducedMotion: boolean;
}

export const initialEngineState: EngineState = {
  status: "loading",
  fallbackReason: null,
  webgl: "unknown",
  tier: "medium",
  cuePosition: 0,
  orbit: { azimuth: 0, elevation: 0, zoom: 1 },
  exploded: false,
  blueprint: false,
  selectedPart: null,
  hoveredPart: null,
  autoRotate: true,
  slowMotion: false,
  reducedMotion: false,
};

export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((s: T) => Partial<T>)): void;
  subscribe(listener: (s: T, prev: T) => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<(s: T, prev: T) => void>();
  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === "function" ? patch(state) : patch;
      let changed = false;
      for (const k in next) {
        if (!Object.is(next[k], state[k])) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      const prev = state;
      state = { ...state, ...next };
      for (const l of [...listeners]) l(state, prev);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const ORBIT_LIMITS = {
  elevation: { min: -25, max: 55 },
  zoom: { min: 0.6, max: 1.6 },
} as const;
