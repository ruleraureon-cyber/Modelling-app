import type { MaterialSpec, ShapeKind, ShapeParams } from "./types";

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  box: "Box",
  roundedBox: "Rounded box",
  sphere: "Sphere",
  cylinder: "Cylinder",
  cone: "Cone",
  torus: "Torus",
  plane: "Plane",
};

export const DEFAULT_PARAMS: { [K in ShapeKind]: ShapeParams[K] } = {
  box: { width: 1, height: 1, depth: 1 },
  roundedBox: { width: 1, height: 1, depth: 1, radius: 0.12 },
  sphere: { radius: 0.5 },
  cylinder: { radiusTop: 0.5, radiusBottom: 0.5, height: 1 },
  cone: { radius: 0.5, height: 1 },
  torus: { radius: 0.5, tube: 0.15 },
  plane: { width: 2, depth: 2 },
};

/** Field metadata for the inspector: label, min, max, step. */
export const PARAM_FIELDS: { [K in ShapeKind]: Array<{ key: keyof ShapeParams[K] & string; label: string; min: number; max: number; step: number }> } = {
  box: [
    { key: "width", label: "Width", min: 0.01, max: 100, step: 0.1 },
    { key: "height", label: "Height", min: 0.01, max: 100, step: 0.1 },
    { key: "depth", label: "Depth", min: 0.01, max: 100, step: 0.1 },
  ],
  roundedBox: [
    { key: "width", label: "Width", min: 0.01, max: 100, step: 0.1 },
    { key: "height", label: "Height", min: 0.01, max: 100, step: 0.1 },
    { key: "depth", label: "Depth", min: 0.01, max: 100, step: 0.1 },
    { key: "radius", label: "Corner radius", min: 0, max: 50, step: 0.02 },
  ],
  sphere: [{ key: "radius", label: "Radius", min: 0.01, max: 50, step: 0.05 }],
  cylinder: [
    { key: "radiusTop", label: "Top radius", min: 0, max: 50, step: 0.05 },
    { key: "radiusBottom", label: "Bottom radius", min: 0, max: 50, step: 0.05 },
    { key: "height", label: "Height", min: 0.01, max: 100, step: 0.1 },
  ],
  cone: [
    { key: "radius", label: "Radius", min: 0.01, max: 50, step: 0.05 },
    { key: "height", label: "Height", min: 0.01, max: 100, step: 0.1 },
  ],
  torus: [
    { key: "radius", label: "Ring radius", min: 0.01, max: 50, step: 0.05 },
    { key: "tube", label: "Tube radius", min: 0.005, max: 25, step: 0.02 },
  ],
  plane: [
    { key: "width", label: "Width", min: 0.01, max: 200, step: 0.1 },
    { key: "depth", label: "Depth", min: 0.01, max: 200, step: 0.1 },
  ],
};

export const DEFAULT_MATERIAL: MaterialSpec = { kind: "plastic", color: "#4f86d9", roughness: 0.45 };

/** Sensible starting look for each finish (used when the finish changes). */
export const MATERIAL_PRESETS: Record<MaterialSpec["kind"], Omit<MaterialSpec, "kind">> = {
  plastic: { color: "#4f86d9", roughness: 0.45 },
  metal: { color: "#cfd3d8", roughness: 0.18 },
  brushedMetal: { color: "#b8925a", roughness: 0.35 },
  glass: { color: "#ffffff", roughness: 0.04 },
  ceramic: { color: "#e8e2d6", roughness: 0.4 },
  fabric: { color: "#8b3a3a", roughness: 0.95 },
};

/** New shapes cycle through these plastic colours so objects are easy to tell apart. */
export const NEW_SHAPE_COLORS = ["#4f86d9", "#e0784a", "#53b07a", "#d6b04a", "#a066c9", "#d95a7a"];

/** Height of the shape's bottom below its origin, so new shapes sit on the grid. */
export function restingHeight(kind: ShapeKind, p: ShapeParams[ShapeKind]): number {
  switch (kind) {
    case "box":
    case "roundedBox":
    case "cylinder":
    case "cone":
      return (p as { height: number }).height / 2;
    case "sphere":
      return (p as ShapeParams["sphere"]).radius;
    case "torus":
      return (p as ShapeParams["torus"]).tube;
    case "plane":
      return 0;
  }
}
