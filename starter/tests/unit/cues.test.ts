import { describe, expect, it } from "vitest";
import { interpolatePose, poseAtPosition, resolveCue, type CameraCue } from "@/engine/camera/cues";
import { cuePositionFromScroll } from "@/engine/scroll/progress";
import { angleDelta, damp, lerpAngle } from "@/engine/core/math";

const cues: CameraCue[] = [
  { id: "hero", azimuth: 30, elevation: 10, frame: { x: 0.4, y: 0, width: 0.5, height: 0.8 }, portraitFrame: { x: 0, y: 0.35, width: 0.9, height: 0.45 } },
  { id: "detail", azimuth: 120, elevation: 30, frame: { x: -0.4, y: 0, width: 0.5, height: 0.8 }, exploded: 0 },
  { id: "exploded", azimuth: 350, elevation: 20, frame: { x: 0, y: 0, width: 0.9, height: 0.9 }, exploded: 1, blueprint: 1, light: 0.5 },
];

describe("cue interpolation", () => {
  it("returns exact cue poses at integer positions", () => {
    expect(poseAtPosition(cues, 0, 1.6)).toEqual(resolveCue(cues[0], 1.6));
    expect(poseAtPosition(cues, 2, 1.6)).toEqual(resolveCue(cues[2], 1.6));
  });

  it("clamps out-of-range positions", () => {
    expect(poseAtPosition(cues, -3, 1.6)).toEqual(resolveCue(cues[0], 1.6));
    expect(poseAtPosition(cues, 99, 1.6)).toEqual(resolveCue(cues[2], 1.6));
  });

  it("interpolates halfway with easing (smoothstep(0.5) = 0.5)", () => {
    const p = poseAtPosition(cues, 0.5, 1.6);
    expect(p.azimuth).toBeCloseTo(75, 6);
    expect(p.elevation).toBeCloseTo(20, 6);
    expect(p.frame.x).toBeCloseTo(0, 6);
  });

  it("eases: a quarter of the scroll moves less than a quarter of the way", () => {
    const p = poseAtPosition(cues, 1.25, 1.6);
    expect(p.exploded).toBeGreaterThan(0);
    expect(p.exploded).toBeLessThan(0.25);
  });

  it("takes the shortest path for azimuth across 0/360", () => {
    const p = poseAtPosition(cues, 1.5, 1.6); // 120 -> 350 should go -130, not +230
    expect(p.azimuth).toBeCloseTo(120 - 65, 6);
    expect(angleDelta(350, 10)).toBe(20);
    expect(lerpAngle(350, 10, 0.5)).toBeCloseTo(360, 6);
  });

  it("uses the portrait frame on narrow screens", () => {
    expect(resolveCue(cues[0], 390 / 844).frame).toEqual(cues[0].portraitFrame);
    expect(resolveCue(cues[0], 1440 / 900).frame).toEqual(cues[0].frame);
  });

  it("interpolatePose endpoints", () => {
    const a = resolveCue(cues[0], 1);
    const b = resolveCue(cues[2], 1);
    expect(interpolatePose(a, b, 0)).toEqual(a);
    expect(interpolatePose(a, b, 1).light).toBe(0.5);
  });

  it("damping is frame-rate independent", () => {
    // 60 steps at 1/60s == 30 steps at 1/30s
    let a = 0;
    let b = 0;
    for (let i = 0; i < 60; i++) a = damp(a, 10, 4, 1 / 60);
    for (let i = 0; i < 30; i++) b = damp(b, 10, 4, 1 / 30);
    expect(a).toBeCloseTo(b, 9);
  });
});

describe("scroll -> cue position", () => {
  const tops = [0, 1000, 2000, 3500];
  it("is 0 at the top and reaches the last cue at the end", () => {
    expect(cuePositionFromScroll(0, 800, tops)).toBe(0);
    expect(cuePositionFromScroll(10000, 800, tops)).toBe(3);
  });
  it("is fractional between section tops (focus line at 35% of the viewport)", () => {
    // y = scroll + 280; halfway between 1000 and 2000 => 1.5
    expect(cuePositionFromScroll(1500 - 280, 800, tops)).toBeCloseTo(1.5, 9);
    expect(cuePositionFromScroll(2750 - 280, 800, tops)).toBeCloseTo(2.5, 9);
  });
  it("handles a single section", () => {
    expect(cuePositionFromScroll(500, 800, [0])).toBe(0);
  });
});
