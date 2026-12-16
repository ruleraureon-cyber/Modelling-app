/**
 * Camera cues: one per page section. A cue describes a camera *pose* in
 * screen-space terms plus scene state (exploded amount, blueprint, light mood).
 * Scroll position maps to a fractional index between cues; poses interpolate.
 */
import { clamp, lerp, lerpAngle, smoothstep } from "../core/math";
import type { ScreenFrame, Vec3 } from "./framing";

export interface CameraCue {
  /** Matches the `data-cue` attribute of the section that triggers it. */
  id: string;
  azimuth: number;
  elevation: number;
  /** Landscape framing, and optionally a different framing for portrait screens. */
  frame: ScreenFrame;
  portraitFrame?: ScreenFrame;
  /** Offset of the look target from the model centre, in model radii. */
  targetOffset?: Vec3;
  fov?: number;
  /** 0 = assembled, 1 = fully exploded. */
  exploded?: number;
  /** 0..1 blend toward blueprint mode (>= 0.5 switches materials). */
  blueprint?: number;
  /** Multiplier for the key/rim lights (mood). */
  light?: number;
  /** Whether idle auto-rotation is allowed at this cue. */
  autoRotate?: boolean;
}

export interface CameraPose {
  azimuth: number;
  elevation: number;
  frame: ScreenFrame;
  targetOffset: Vec3;
  fov: number;
  exploded: number;
  blueprint: number;
  light: number;
  autoRotate: number;
}

export const DEFAULT_FOV = 35;
/** Aspect ratios below this use `portraitFrame`. */
export const PORTRAIT_ASPECT = 0.9;

export function resolveCue(cue: CameraCue, aspect: number): CameraPose {
  const frame = aspect < PORTRAIT_ASPECT && cue.portraitFrame ? cue.portraitFrame : cue.frame;
  return {
    azimuth: cue.azimuth,
    elevation: cue.elevation,
    frame: { ...frame },
    targetOffset: cue.targetOffset ?? [0, 0, 0],
    fov: cue.fov ?? DEFAULT_FOV,
    exploded: cue.exploded ?? 0,
    blueprint: cue.blueprint ?? 0,
    light: cue.light ?? 1,
    autoRotate: cue.autoRotate === false ? 0 : 1,
  };
}

export function interpolatePose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const k = clamp(t);
  const l = (x: number, y: number) => lerp(x, y, k);
  return {
    azimuth: lerpAngle(a.azimuth, b.azimuth, k),
    elevation: l(a.elevation, b.elevation),
    frame: {
      x: l(a.frame.x, b.frame.x),
      y: l(a.frame.y, b.frame.y),
      width: l(a.frame.width, b.frame.width),
      height: l(a.frame.height, b.frame.height),
    },
    targetOffset: [
      l(a.targetOffset[0], b.targetOffset[0]),
      l(a.targetOffset[1], b.targetOffset[1]),
      l(a.targetOffset[2], b.targetOffset[2]),
    ],
    fov: l(a.fov, b.fov),
    exploded: l(a.exploded, b.exploded),
    blueprint: l(a.blueprint, b.blueprint),
    light: l(a.light, b.light),
    autoRotate: l(a.autoRotate, b.autoRotate),
  };
}

/**
 * Pose at a fractional cue position (e.g. 1.25 = a quarter of the way from cue 1
 * to cue 2). The transition is eased so cues "settle" when a section is in view.
 */
export function poseAtPosition(
  cues: readonly CameraCue[],
  position: number,
  aspect: number,
  ease: (t: number) => number = smoothstep,
): CameraPose {
  if (cues.length === 0) throw new Error("poseAtPosition needs at least one cue");
  const p = clamp(position, 0, cues.length - 1);
  const i = Math.min(Math.floor(p), cues.length - 1);
  const a = resolveCue(cues[i], aspect);
  if (i >= cues.length - 1) return a;
  return interpolatePose(a, resolveCue(cues[i + 1], aspect), ease(p - i));
}

export function cueIndex(cues: readonly CameraCue[], id: string): number {
  return cues.findIndex((c) => c.id === id);
}
