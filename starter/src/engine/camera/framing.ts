/**
 * Screen-space framing. Instead of fixed world distances, a cue says *where on
 * screen* the object should sit and *how much of the screen* it may use; the
 * camera distance is derived from the field of view and the viewport aspect,
 * so the object fits on a 320px phone and a 2560px monitor alike.
 */
import { DEG2RAD } from "../core/math";

/** A target rectangle on screen, in normalised device coordinates. */
export interface ScreenFrame {
  /** Centre of the object on screen, -1 (left) .. 1 (right). */
  x: number;
  /** Centre of the object on screen, -1 (bottom) .. 1 (top). */
  y: number;
  /** Fraction of the viewport width the object may occupy (0..1]. */
  width: number;
  /** Fraction of the viewport height the object may occupy (0..1]. */
  height: number;
}

export type Vec3 = [number, number, number];

/**
 * Distance from a bounding sphere's centre at which the sphere fits inside the
 * given fraction of the viewport (both axes), with `padding` (>1 = margin).
 */
export function fitDistance(
  radius: number,
  fovYDeg: number,
  aspect: number,
  frame: Pick<ScreenFrame, "width" | "height"> = { width: 1, height: 1 },
  padding = 1.05,
): number {
  const tanHalfY = Math.tan((fovYDeg * DEG2RAD) / 2);
  const tanV = tanHalfY * Math.max(frame.height, 1e-3);
  const tanH = tanHalfY * aspect * Math.max(frame.width, 1e-3);
  const halfAngle = Math.atan(Math.min(tanV, tanH));
  return (radius * padding) / Math.sin(halfAngle);
}

/** Unit direction from target to camera for azimuth/elevation in degrees (Y up, azimuth 0 = +Z). */
export function orbitDirection(azimuthDeg: number, elevationDeg: number): Vec3 {
  const az = azimuthDeg * DEG2RAD;
  const el = elevationDeg * DEG2RAD;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface CameraPlacement {
  position: Vec3;
  lookAt: Vec3;
  distance: number;
}

/**
 * Place a camera so a sphere (centre, radius) appears at `frame.x/y` on screen
 * and fills at most `frame.width/height` of it. The view direction is preserved;
 * the look-at point is shifted sideways so the object lands off-centre.
 */
export function placeCamera(opts: {
  center: Vec3;
  radius: number;
  azimuth: number;
  elevation: number;
  fovY: number;
  aspect: number;
  frame: ScreenFrame;
  padding?: number;
  zoom?: number;
}): CameraPlacement {
  const { center, radius, fovY, aspect, frame } = opts;
  const distance = fitDistance(radius, fovY, aspect, frame, opts.padding) / (opts.zoom ?? 1);
  const back = orbitDirection(opts.azimuth, opts.elevation); // target -> camera
  const forward: Vec3 = [-back[0], -back[1], -back[2]];
  let right = cross(forward, [0, 1, 0]);
  if (Math.hypot(...right) < 1e-6) right = [1, 0, 0];
  right = norm(right);
  const up = norm(cross(right, forward));
  const halfH = distance * Math.tan((fovY * DEG2RAD) / 2);
  const halfW = halfH * aspect;
  // Shift the look-at point opposite to where the object should appear.
  const sx = -frame.x * halfW;
  const sy = -frame.y * halfH;
  const lookAt: Vec3 = [
    center[0] + right[0] * sx + up[0] * sy,
    center[1] + right[1] * sx + up[1] * sy,
    center[2] + right[2] * sx + up[2] * sy,
  ];
  const position: Vec3 = [lookAt[0] + back[0] * distance, lookAt[1] + back[1] * distance, lookAt[2] + back[2] * distance];
  return { position, lookAt, distance };
}
