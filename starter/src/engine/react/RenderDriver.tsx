"use client";
/**
 * Hands rendering to the shared clock: the Canvas runs with frameloop="never"
 * and this subscriber renders once per clock tick (last, after camera/lights).
 * Also samples frame times for adaptive quality and wires the director.
 */
import { advance, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { ClockPriority } from "../core/clock";
import { AdaptiveQuality } from "../core/quality";
import { useEngine } from "./context";
import { attachDirector } from "./director";

export function RenderDriver({ onFirstFrame }: { onFirstFrame: () => void }) {
  const engine = useEngine();
  const get = useThree((s) => s.get);

  useEffect(() => attachDirector(engine), [engine]);

  useEffect(() => {
    const { clock, store, loop } = engine;
    let rendered = false;
    const adaptive = new AdaptiveQuality(store.get().tier);
    let lastFrame = -1;
    // Compile shaders without blocking the main thread (KHR_parallel_shader_compile
    // where available) before the first real frame.
    let compile: "pending" | "running" | "done" = "pending";
    let cancelled = false;
    const off = clock.subscribe(({ rawDelta, frame }) => {
      const state = get();
      if (compile !== "done") {
        if (compile === "pending") {
          compile = "running";
          state.gl
            .compileAsync(state.scene, state.camera)
            .catch(() => undefined)
            .finally(() => {
              compile = "done";
              if (!cancelled) loop.invalidate();
            });
        }
        return;
      }
      advance(clock.elapsed, false, state);
      if (!rendered) {
        rendered = true;
        onFirstFrame();
      }
      // Only consecutive frames say anything about frame rate.
      if (lastFrame === frame - 1 && loop.isRunning) {
        const next = adaptive.sample(rawDelta);
        if (next) store.set({ tier: next });
      }
      lastFrame = frame;
    }, ClockPriority.render);
    return () => {
      cancelled = true;
      off();
    };
  }, [engine, get, onFirstFrame]);

  return null;
}
