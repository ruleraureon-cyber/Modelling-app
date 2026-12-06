/**
 * Project files (.modeller.json). Opening a file never trusts it: every field
 * is checked and clamped, unknown fields are dropped, and a clear error is
 * returned for anything that isn't a Modeller project.
 */
import { DEFAULT_MATERIAL, DEFAULT_PARAMS, PARAM_FIELDS } from "./shapes";
import { MATERIAL_KINDS, SHAPE_KINDS, type MaterialSpec, type ProjectDoc, type SceneNode, type ShapeKind, type Vec3 } from "./types";

export const PROJECT_EXTENSION = ".modeller.json";
export const MAX_NODES = 2000;

export type ParseResult = { ok: true; doc: ProjectDoc; warnings: string[] } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min = -1e6, max = 1e6) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
const vec = (v: unknown, fallback: Vec3, min?: number, max?: number): Vec3 =>
  Array.isArray(v) && v.length === 3 ? [num(v[0], fallback[0], min, max), num(v[1], fallback[1], min, max), num(v[2], fallback[2], min, max)] : fallback;
const COLOR = /^#[0-9a-f]{6}$/i;

function parseMaterial(v: unknown): MaterialSpec {
  if (!isObj(v)) return { ...DEFAULT_MATERIAL };
  return {
    kind: MATERIAL_KINDS.includes(v.kind as MaterialSpec["kind"]) ? (v.kind as MaterialSpec["kind"]) : DEFAULT_MATERIAL.kind,
    color: typeof v.color === "string" && COLOR.test(v.color) ? v.color.toLowerCase() : DEFAULT_MATERIAL.color,
    roughness: num(v.roughness, DEFAULT_MATERIAL.roughness, 0, 1),
  };
}

function parseNode(v: unknown, index: number, seen: Set<string>): SceneNode | string {
  if (!isObj(v)) return `object ${index + 1} is not valid`;
  const kind = v.kind as ShapeKind;
  if (!SHAPE_KINDS.includes(kind)) return `object ${index + 1} has an unknown shape "${String(v.kind)}"`;
  let id = typeof v.id === "string" && /^[\w-]{1,64}$/.test(v.id) ? v.id : `imported-${index}`;
  while (seen.has(id)) id = `${id}-${index}`;
  seen.add(id);
  const rawParams = isObj(v.params) ? v.params : {};
  const params: Record<string, number> = {};
  for (const f of PARAM_FIELDS[kind]) {
    params[f.key] = num(rawParams[f.key], (DEFAULT_PARAMS[kind] as Record<string, number>)[f.key], f.min, f.max);
  }
  return {
    id,
    name: typeof v.name === "string" && v.name.trim() ? v.name.trim().slice(0, 80) : `Object ${index + 1}`,
    kind,
    params,
    position: vec(v.position, [0, 0, 0]),
    rotation: vec(v.rotation, [0, 0, 0], -36000, 36000),
    scale: vec(v.scale, [1, 1, 1], 0.001, 1000),
    material: parseMaterial(v.material),
    visible: v.visible !== false,
  } as SceneNode;
}

export function parseProject(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn’t a Modeller project (it isn’t valid JSON)." };
  }
  if (!isObj(data) || data.format !== "modeller-project") return { ok: false, error: "This file isn’t a Modeller project." };
  if (data.version !== 1) return { ok: false, error: `This project was saved by a newer version of Modeller (format ${String(data.version)}).` };
  if (!Array.isArray(data.nodes)) return { ok: false, error: "This project file is damaged (no objects list)." };
  if (data.nodes.length > MAX_NODES) return { ok: false, error: `This project has more than ${MAX_NODES} objects, which Modeller can’t open.` };
  const warnings: string[] = [];
  const seen = new Set<string>();
  const nodes: SceneNode[] = [];
  data.nodes.forEach((raw, i) => {
    const n = parseNode(raw, i, seen);
    if (typeof n === "string") warnings.push(`Skipped ${n}.`);
    else nodes.push(n);
  });
  const name = typeof data.name === "string" && data.name.trim() ? data.name.trim().slice(0, 80) : "Untitled model";
  return { ok: true, doc: { format: "modeller-project", version: 1, name, nodes }, warnings };
}

export function serializeProject(doc: ProjectDoc): string {
  return JSON.stringify(doc, null, 2);
}

/** Safe file name from a project name. */
export function fileBaseName(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase()
      .slice(0, 60) || "model"
  );
}
