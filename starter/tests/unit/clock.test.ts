import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import gsap from "gsap";
import { describe, expect, it } from "vitest";
import { ClockPriority, SharedClock } from "@/engine/core/clock";
import { FrameLoop } from "@/engine/core/frame-loop";
import { createClockTimeline } from "@/engine/core/gsap-clock";

function fakeRaf() {
  let id = 0;
  const queue = new Map<number, (t: number) => void>();
  let now = 0;
  return {
    raf: (cb: (t: number) => void) => {
      queue.set(++id, cb);
      return id;
    },
    caf: (i: number) => void queue.delete(i),
    /** Run one animation frame (16.67 ms later). */
    step() {
      now += 1000 / 60;
      const cbs = [...queue.values()];
      queue.clear();
      cbs.forEach((cb) => cb(now));
      return cbs.length;
    },
    get pending() {
      return queue.size;
    },
  };
}

describe("shared clock", () => {
  it("runs subscribers in priority order and applies timeScale", () => {
    const clock = new SharedClock();
    const order: string[] = [];
    clock.subscribe(() => order.push("render"), ClockPriority.render);
    clock.subscribe(() => order.push("camera"), ClockPriority.camera);
    clock.subscribe(() => order.push("input"), ClockPriority.input);
    clock.timeScale = 0.25;
    const t = clock.tick(1 / 60);
    expect(order).toEqual(["input", "camera", "render"]);
    expect(t.delta).toBeCloseTo(1 / 240, 9);
    expect(t.rawDelta).toBeCloseTo(1 / 60, 9);
  });

  it("clamps big gaps so animations never jump", () => {
    const clock = new SharedClock();
    expect(clock.tick(5).delta).toBeCloseTo(1 / 15, 9);
  });

  it("unsubscribe works, including during a tick", () => {
    const clock = new SharedClock();
    let n = 0;
    const off = clock.subscribe(() => {
      n++;
      off();
    });
    clock.tick(0.01);
    clock.tick(0.01);
    expect(n).toBe(1);
    expect(clock.subscriberCount).toBe(0);
  });
});

describe("frame loop", () => {
  it("is demand-driven: no frames unless invalidated, stops when idle", () => {
    const r = fakeRaf();
    const loop = new FrameLoop(new SharedClock(), r);
    expect(r.pending).toBe(0);
    loop.invalidate();
    expect(r.step()).toBe(1);
    expect(r.pending).toBe(0); // idle again
    expect(loop.frames).toBe(1);
  });

  it("keeps running while a subscriber keeps asking for frames", () => {
    const r = fakeRaf();
    const clock = new SharedClock();
    const loop = new FrameLoop(clock, r);
    let remaining = 5;
    clock.subscribe(() => {
      if (--remaining > 0) loop.invalidate();
    });
    loop.invalidate();
    for (let i = 0; i < 10; i++) r.step();
    expect(loop.frames).toBe(5);
  });

  it("stops completely while paused (hidden tab) and resumes afterwards", () => {
    const r = fakeRaf();
    const clock = new SharedClock();
    const loop = new FrameLoop(clock, r);
    clock.subscribe(() => loop.invalidate()); // continuous animation (e.g. auto-rotate)
    loop.invalidate();
    r.step();
    r.step();
    expect(loop.frames).toBe(2);
    loop.setPaused("hidden", true);
    expect(r.pending).toBe(0);
    for (let i = 0; i < 10; i++) r.step();
    loop.invalidate();
    expect(loop.frames).toBe(2);
    expect(loop.stats.pausedBy).toEqual(["hidden"]);
    loop.setPaused("hidden", false);
    r.step();
    expect(loop.frames).toBe(3);
  });

  it("needs every pause reason cleared", () => {
    const r = fakeRaf();
    const loop = new FrameLoop(new SharedClock(), r);
    loop.setPaused("hidden", true);
    loop.setPaused("offscreen", true);
    loop.setPaused("hidden", false);
    expect(loop.isPaused).toBe(true);
    expect(r.pending).toBe(0);
  });
});

describe("GSAP timelines on the shared clock", () => {
  it("advance only when the clock ticks, scaled by slow motion", () => {
    const clock = new SharedClock();
    const target = { x: 0 };
    const { timeline, dispose } = createClockTimeline(gsap, clock);
    timeline.to(target, { x: 100, duration: 1, ease: "none" });
    expect(target.x).toBe(0);
    clock.tick(0.05);
    clock.tick(0.05);
    expect(target.x).toBeCloseTo(10, 5);
    clock.timeScale = 0.5;
    clock.tick(0.05);
    expect(target.x).toBeCloseTo(12.5, 5);
    dispose();
    clock.tick(0.05);
    expect(target.x).toBeCloseTo(12.5, 5);
  });
});

describe("no stray animation loops", () => {
  // Every animation must go through the shared clock. Only frame-loop.ts may call
  // requestAnimationFrame, and nothing may use R3F's useFrame.
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f)) files.push(p);
    }
  };
  walk(join(__dirname, "../../src"));

  it("only the frame loop requests animation frames", () => {
    const offenders = files.filter((f) => !f.endsWith("frame-loop.ts") && /requestAnimationFrame\s*\(|setInterval\s*\(/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("nothing uses useFrame", () => {
    const offenders = files.filter((f) => /\buseFrame\s*\(/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
