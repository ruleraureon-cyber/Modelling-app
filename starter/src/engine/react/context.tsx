"use client";
/**
 * Engine context: one clock, one frame loop, one store, one exploded-view
 * system per page. Everything else (canvas, camera, lights, controls, scroll
 * tracking, section reveals) reads from here.
 */
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Camera } from "three";
import type { CameraCue, CameraPose } from "../camera/cues";
import { poseAtPosition } from "../camera/cues";
import { ClockPriority, SharedClock, type ClockSubscriber } from "../core/clock";
import { FrameLoop } from "../core/frame-loop";
import { createStore, initialEngineState, type EngineState, type Store } from "../core/store";
import { ExplodedView } from "../exploded/exploded-view";

export interface EngineBounds {
  center: [number, number, number];
  radius: number;
}

/** Mutable per-frame values shared between clock subscribers (no React state). */
export interface FrameState {
  pose: CameraPose;
  aspect: number;
  camera: Camera | null;
  viewport: { width: number; height: number };
  /** Bounding sphere of the assembled model. */
  bounds: EngineBounds;
  /** Bounding sphere when fully exploded (framing blends toward it). */
  explodedBounds: EngineBounds;
  /** Smoothed exploded amount actually applied this frame. */
  exploded: number;
  dragging: boolean;
}

export interface Engine {
  clock: SharedClock;
  loop: FrameLoop;
  store: Store<EngineState>;
  exploded: ExplodedView;
  cues: readonly CameraCue[];
  frame: FrameState;
  /** Bumped when parts are (un)registered so lists re-render. */
  parts: Store<{ version: number }>;
  /** Update per-frame shared values (from effects; avoids mutating hook values). */
  setFrame(patch: Partial<FrameState>): void;
}

const EngineContext = createContext<Engine | null>(null);

export function createEngine(cues: readonly CameraCue[], options: { blueprintColor?: string; highlightColor?: string } = {}): Engine {
  const clock = new SharedClock();
  const loop = new FrameLoop(clock);
  const engine: Engine = {
    clock,
    loop,
    store: createStore<EngineState>({ ...initialEngineState }),
    exploded: new ExplodedView({ blueprintColor: options.blueprintColor, highlightColor: options.highlightColor }),
    cues,
    frame: {
      pose: poseAtPosition(cues, 0, 16 / 9),
      aspect: 16 / 9,
      camera: null,
      viewport: { width: 1, height: 1 },
      bounds: { center: [0, 0, 0], radius: 1 },
      explodedBounds: { center: [0, 0, 0], radius: 1 },
      exploded: 0,
      dragging: false,
    },
    parts: createStore({ version: 0 }),
    setFrame(patch) {
      Object.assign(engine.frame, patch);
      loop.invalidate();
    },
  };
  return engine;
}

function readToken(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function EngineProvider({ cues, children }: { cues: readonly CameraCue[]; children: ReactNode }) {
  const [engine] = useState(() =>
    createEngine(cues, {
      blueprintColor: readToken("--color-blueprint", "#7cc4ff"),
      highlightColor: readToken("--color-highlight", "#ffb547"),
    }),
  );

  useEffect(() => {
    const { loop, store, clock } = engine;

    // Pause every frame while the tab is hidden.
    const onVisibility = () => loop.setPaused("hidden", document.visibilityState === "hidden");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);

    // Reduced motion: no auto-rotate, no camera easing, instant reveals.
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => {
      store.set({ reducedMotion: mq.matches, autoRotate: !mq.matches && store.get().autoRotate });
      loop.invalidate();
    };
    store.set({ reducedMotion: mq.matches, autoRotate: !mq.matches });
    mq.addEventListener("change", onMotion);

    // Slow motion = clock time scale; any state change needs a frame.
    const offStore = store.subscribe((s, prev) => {
      clock.timeScale = s.slowMotion ? 0.25 : 1;
      if (s !== prev) loop.invalidate();
    });

    // Read-only stats for QA tooling (Playwright reads these).
    const w = window as unknown as { __engine?: unknown };
    w.__engine = {
      get frames() {
        return loop.frames;
      },
      get running() {
        return loop.isRunning;
      },
      get pausedBy() {
        return loop.stats.pausedBy;
      },
      get state() {
        return store.get();
      },
    };

    loop.invalidate();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMotion);
      offStore();
      loop.destroy();
      engine.exploded.dispose();
      delete w.__engine;
    };
  }, [engine]);

  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}

export function useEngine(): Engine {
  const e = useContext(EngineContext);
  if (!e) throw new Error("useEngine must be used inside <EngineProvider>");
  return e;
}

export function useEngineState<T>(selector: (s: EngineState) => T): T {
  const { store } = useEngine();
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.get()),
    () => selector(initialEngineState),
  );
}

/** Subscribe to the shared clock for the lifetime of the component. */
export function useClock(fn: ClockSubscriber, priority: number = ClockPriority.animation): void {
  const { clock } = useEngine();
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => clock.subscribe((t) => ref.current(t), priority), [clock, priority]);
}

export function usePartsVersion(): number {
  const { parts } = useEngine();
  return useSyncExternalStore(parts.subscribe, () => parts.get().version, () => 0);
}
