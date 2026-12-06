/**
 * The project document: plain, serialisable data. The 3D view is derived from
 * it; every edit is a reducer action, which is what makes undo/redo, autosave
 * and project files reliable.
 */
import type { MaterialKind } from "@/engine/materials/library";

export type Vec3 = [number, number, number];

export const SHAPE_KINDS = ["box", "roundedBox", "sphere", "cylinder", "cone", "torus", "plane"] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

export interface ShapeParams {
  box: { width: number; height: number; depth: number };
  roundedBox: { width: number; height: number; depth: number; radius: number };
  sphere: { radius: number };
  cylinder: { radiusTop: number; radiusBottom: number; height: number };
  cone: { radius: number; height: number };
  torus: { radius: number; tube: number };
  plane: { width: number; depth: number };
}

export const MATERIAL_KINDS: readonly MaterialKind[] = ["plastic", "metal", "brushedMetal", "glass", "ceramic", "fabric"];

export interface MaterialSpec {
  kind: MaterialKind;
  color: string;
  roughness: number;
}

interface NodeBase<K extends ShapeKind> {
  id: string;
  name: string;
  kind: K;
  params: ShapeParams[K];
  position: Vec3;
  /** Degrees, XYZ order. */
  rotation: Vec3;
  scale: Vec3;
  material: MaterialSpec;
  visible: boolean;
}

export type SceneNode = { [K in ShapeKind]: NodeBase<K> }[ShapeKind];

export interface ProjectDoc {
  format: "modeller-project";
  version: 1;
  name: string;
  nodes: SceneNode[];
}

export type TransformMode = "translate" | "rotate" | "scale";
