import type { CameraCue } from "@/engine";

/**
 * Demo camera cues, one per section (matched by the section's `cue` prop).
 * Frames are screen-space: x/y = where the object sits (-1..1), width/height =
 * how much of the screen it may use. Portrait frames put it in the top half.
 */
const portraitTop = { x: 0, y: 0.45, width: 0.92, height: 0.46 };

export const demoCues: CameraCue[] = [
  { id: "hero", azimuth: 25, elevation: 12, frame: { x: 0.42, y: -0.02, width: 0.5, height: 0.82 }, portraitFrame: portraitTop },
  {
    id: "materials",
    azimuth: -50,
    elevation: 6,
    fov: 30,
    targetOffset: [0, 0.15, 0],
    frame: { x: -0.45, y: 0, width: 0.46, height: 0.95 },
    portraitFrame: { ...portraitTop, height: 0.55, width: 1.1 },
    autoRotate: false,
    light: 1.15,
  },
  { id: "construction", azimuth: 55, elevation: 18, exploded: 1, frame: { x: 0.42, y: 0, width: 0.48, height: 0.9 }, portraitFrame: portraitTop, autoRotate: false },
  { id: "blueprint", azimuth: 0, elevation: 22, exploded: 0.6, blueprint: 1, frame: { x: -0.42, y: 0, width: 0.48, height: 0.88 }, portraitFrame: portraitTop, light: 0.6, autoRotate: false },
  { id: "inspect", azimuth: 35, elevation: 14, frame: { x: 0.42, y: 0, width: 0.5, height: 0.82 }, portraitFrame: portraitTop },
  { id: "contact", azimuth: 210, elevation: 20, frame: { x: 0.5, y: 0.05, width: 0.35, height: 0.6 }, portraitFrame: { ...portraitTop, height: 0.3 }, light: 0.7 },
];
