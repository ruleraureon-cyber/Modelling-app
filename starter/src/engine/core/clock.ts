/**
 * The ONE shared animation clock.
 *
 * Every time-based thing in the engine (camera, lights, exploded view, object
 * animation, section reveals, GSAP timelines, the WebGL render itself) subscribes
 * here instead of running its own requestAnimationFrame / useFrame loop. The clock
 * is advanced by a single FrameLoop (see frame-loop.ts).
 */

export interface ClockTick {
  /** Scaled seconds since the previous tick (slow motion applies). */
  delta: number;
  /** Unscaled seconds since the previous tick (clamped). */
  rawDelta: number;
  /** Scaled seconds since the clock started. */
  elapsed: number;
  /** Frame counter. */
  frame: number;
}

export type ClockSubscriber = (tick: ClockTick) => void;

/** Conventional priorities: lower runs first. */
export const ClockPriority = {
  input: 0,
  scroll: 5,
  animation: 10,
  exploded: 20,
  camera: 30,
  lights: 40,
  sections: 45,
  render: 100,
  overlay: 110,
} as const;

interface Subscription {
  fn: ClockSubscriber;
  priority: number;
  order: number;
}

export class SharedClock {
  elapsed = 0;
  frame = 0;
  /** 1 = real time, 0.25 = slow motion, 0 = frozen (render still happens). */
  timeScale = 1;
  /** Large gaps (tab switch, debugger) are clamped so animations don't jump. */
  readonly maxDelta: number;
  private subs: Subscription[] = [];
  private counter = 0;

  constructor(options: { maxDelta?: number } = {}) {
    this.maxDelta = options.maxDelta ?? 1 / 15;
  }

  subscribe(fn: ClockSubscriber, priority: number = ClockPriority.animation): () => void {
    const sub: Subscription = { fn, priority, order: this.counter++ };
    this.subs.push(sub);
    this.subs.sort((a, b) => a.priority - b.priority || a.order - b.order);
    return () => {
      this.subs = this.subs.filter((s) => s !== sub);
    };
  }

  get subscriberCount(): number {
    return this.subs.length;
  }

  tick(rawSeconds: number): ClockTick {
    const rawDelta = Math.min(Math.max(rawSeconds, 0), this.maxDelta);
    const delta = rawDelta * this.timeScale;
    this.elapsed += delta;
    this.frame += 1;
    const tick: ClockTick = { delta, rawDelta, elapsed: this.elapsed, frame: this.frame };
    // Copy so subscribers may unsubscribe during the tick.
    for (const sub of [...this.subs]) sub.fn(tick);
    return tick;
  }
}
