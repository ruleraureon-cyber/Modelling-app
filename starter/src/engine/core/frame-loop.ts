import type { SharedClock } from "./clock";

/**
 * The single requestAnimationFrame loop for the whole site.
 *
 * - Demand-driven: it only schedules a frame when something called `invalidate()`
 *   (scroll, pointer, resize, state change) or a subscriber is still animating
 *   (camera settling, auto-rotate, a timeline) and asked for another frame.
 * - Pausable by reason: while any pause reason is set (tab hidden, canvas
 *   off-screen, ...) no frames run at all.
 */

export type PauseReason = "hidden" | "offscreen" | "fallback" | (string & {});

export interface FrameLoopDeps {
  raf: (cb: (timeMs: number) => void) => number;
  caf: (id: number) => void;
}

export interface FrameLoopStats {
  frames: number;
  running: boolean;
  pausedBy: string[];
}

export class FrameLoop {
  readonly clock: SharedClock;
  private deps: FrameLoopDeps;
  private rafId: number | null = null;
  private lastTime: number | null = null;
  private pending = 0;
  private pauses = new Set<string>();
  private destroyed = false;
  frames = 0;

  constructor(clock: SharedClock, deps?: Partial<FrameLoopDeps>) {
    this.clock = clock;
    const g = globalThis as typeof globalThis & {
      requestAnimationFrame?: (cb: FrameRequestCallback) => number;
      cancelAnimationFrame?: (id: number) => void;
    };
    this.deps = {
      raf: deps?.raf ?? ((cb) => g.requestAnimationFrame!(cb)),
      caf: deps?.caf ?? ((id) => g.cancelAnimationFrame!(id)),
    };
  }

  /** Request `frames` more frames (default 1). Cheap to call often. */
  invalidate(frames = 1): void {
    if (this.destroyed) return;
    this.pending = Math.max(this.pending, frames);
    this.schedule();
  }

  setPaused(reason: PauseReason, paused: boolean): void {
    if (paused) {
      this.pauses.add(reason);
      if (this.rafId !== null) {
        this.deps.caf(this.rafId);
        this.rafId = null;
      }
      this.lastTime = null;
    } else {
      this.pauses.delete(reason);
      // Resume with a fresh frame so the scene is up to date.
      this.invalidate();
    }
  }

  get isPaused(): boolean {
    return this.pauses.size > 0;
  }

  get isRunning(): boolean {
    return this.rafId !== null;
  }

  get stats(): FrameLoopStats {
    return { frames: this.frames, running: this.isRunning, pausedBy: [...this.pauses] };
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) this.deps.caf(this.rafId);
    this.rafId = null;
  }

  private schedule(): void {
    if (this.rafId !== null || this.pending <= 0 || this.isPaused || this.destroyed) return;
    this.rafId = this.deps.raf(this.onFrame);
  }

  private onFrame = (timeMs: number): void => {
    this.rafId = null;
    if (this.isPaused || this.destroyed) return;
    const dt = this.lastTime === null ? 1 / 60 : (timeMs - this.lastTime) / 1000;
    this.lastTime = timeMs;
    this.pending -= 1;
    this.frames += 1;
    this.clock.tick(dt);
    if (this.pending > 0) {
      this.schedule();
    } else {
      // Idle: next frame's delta should not include the idle gap.
      this.lastTime = null;
    }
  };
}
