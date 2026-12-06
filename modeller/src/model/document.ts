/**
 * Editor state + reducer. Pure: no three.js, no DOM. Undo/redo stores whole
 * document snapshots (documents are small; this keeps every action trivially
 * reversible). Selection is not part of history.
 */
import { DEFAULT_MATERIAL, DEFAULT_PARAMS, NEW_SHAPE_COLORS, restingHeight, SHAPE_LABELS } from "./shapes";
import type { MaterialSpec, ProjectDoc, SceneNode, ShapeKind, ShapeParams, Vec3 } from "./types";

export const HISTORY_LIMIT = 100;

export interface EditorState {
  doc: ProjectDoc;
  selectedId: string | null;
  past: ProjectDoc[];
  future: ProjectDoc[];
}

export type NodePatch = Partial<Pick<SceneNode, "name" | "position" | "rotation" | "scale" | "visible">> & {
  params?: Partial<ShapeParams[ShapeKind]>;
  material?: Partial<MaterialSpec>;
};

export type Action =
  | { type: "add"; kind: ShapeKind; id: string; position?: Vec3 }
  | { type: "update"; id: string; patch: NodePatch }
  | { type: "remove"; id: string }
  | { type: "duplicate"; id: string; newId: string }
  | { type: "select"; id: string | null }
  | { type: "rename-project"; name: string }
  | { type: "load"; doc: ProjectDoc }
  | { type: "clear" }
  | { type: "undo" }
  | { type: "redo" };

export function emptyDoc(name = "Untitled model"): ProjectDoc {
  return { format: "modeller-project", version: 1, name, nodes: [] };
}

export function initialState(doc: ProjectDoc = emptyDoc()): EditorState {
  return { doc, selectedId: null, past: [], future: [] };
}

let counter = 0;
/** Unique id for new nodes (callers pass ids in, so the reducer stays pure). */
export function newId(): string {
  counter += 1;
  return `n${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

function uniqueName(nodes: readonly SceneNode[], base: string): string {
  const names = new Set(nodes.map((n) => n.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}

export function createNode(kind: ShapeKind, id: string, nodes: readonly SceneNode[], position?: Vec3): SceneNode {
  const params = { ...DEFAULT_PARAMS[kind] };
  return {
    id,
    name: uniqueName(nodes, SHAPE_LABELS[kind]),
    kind,
    params,
    position: position ?? [0, restingHeight(kind, params), 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    material: { ...DEFAULT_MATERIAL, color: NEW_SHAPE_COLORS[nodes.length % NEW_SHAPE_COLORS.length] },
    visible: true,
  } as SceneNode;
}

/** Apply a document change and record it in history. */
function commit(state: EditorState, doc: ProjectDoc, selectedId = state.selectedId): EditorState {
  if (doc === state.doc) return { ...state, selectedId };
  const past = [...state.past, state.doc].slice(-HISTORY_LIMIT);
  return { doc, selectedId, past, future: [] };
}

const sameVec = (a: Vec3, b: Vec3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

export function applyPatch(node: SceneNode, patch: NodePatch): SceneNode {
  const next = {
    ...node,
    ...(patch.name !== undefined ? { name: patch.name.trim() || node.name } : null),
    ...(patch.position ? { position: patch.position } : null),
    ...(patch.rotation ? { rotation: patch.rotation } : null),
    ...(patch.scale ? { scale: patch.scale } : null),
    ...(patch.visible !== undefined ? { visible: patch.visible } : null),
    params: patch.params ? { ...node.params, ...patch.params } : node.params,
    material: patch.material ? { ...node.material, ...patch.material } : node.material,
  } as SceneNode;
  const unchanged =
    next.name === node.name &&
    sameVec(next.position, node.position) &&
    sameVec(next.rotation, node.rotation) &&
    sameVec(next.scale, node.scale) &&
    next.visible === node.visible &&
    JSON.stringify(next.params) === JSON.stringify(node.params) &&
    JSON.stringify(next.material) === JSON.stringify(node.material);
  return unchanged ? node : next;
}

export function reducer(state: EditorState, action: Action): EditorState {
  const { doc } = state;
  switch (action.type) {
    case "add": {
      const node = createNode(action.kind, action.id, doc.nodes, action.position);
      return commit(state, { ...doc, nodes: [...doc.nodes, node] }, node.id);
    }
    case "update": {
      let changed = false;
      const nodes = doc.nodes.map((n) => {
        if (n.id !== action.id) return n;
        const next = applyPatch(n, action.patch);
        if (next !== n) changed = true;
        return next;
      });
      return changed ? commit(state, { ...doc, nodes }) : state;
    }
    case "remove": {
      if (!doc.nodes.some((n) => n.id === action.id)) return state;
      const nodes = doc.nodes.filter((n) => n.id !== action.id);
      return commit(state, { ...doc, nodes }, state.selectedId === action.id ? null : state.selectedId);
    }
    case "duplicate": {
      const src = doc.nodes.find((n) => n.id === action.id);
      if (!src) return state;
      const copy = {
        ...structuredClone(src),
        id: action.newId,
        name: uniqueName(doc.nodes, `${src.name} copy`),
        position: [src.position[0] + 0.5, src.position[1], src.position[2] + 0.5],
      } as SceneNode;
      const i = doc.nodes.indexOf(src);
      const nodes = [...doc.nodes.slice(0, i + 1), copy, ...doc.nodes.slice(i + 1)];
      return commit(state, { ...doc, nodes }, copy.id);
    }
    case "select":
      return action.id === state.selectedId || (action.id && !doc.nodes.some((n) => n.id === action.id)) ? state : { ...state, selectedId: action.id };
    case "rename-project": {
      const name = action.name.trim();
      return name && name !== doc.name ? commit(state, { ...doc, name }) : state;
    }
    case "load":
      return initialState(action.doc);
    case "clear":
      return doc.nodes.length ? commit(state, { ...doc, nodes: [] }, null) : state;
    case "undo": {
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      const selectedId = prev.nodes.some((n) => n.id === state.selectedId) ? state.selectedId : null;
      return { doc: prev, selectedId, past: state.past.slice(0, -1), future: [state.doc, ...state.future] };
    }
    case "redo": {
      const next = state.future[0];
      if (!next) return state;
      const selectedId = next.nodes.some((n) => n.id === state.selectedId) ? state.selectedId : null;
      return { doc: next, selectedId, past: [...state.past, state.doc], future: state.future.slice(1) };
    }
  }
}

export const selectedNode = (s: EditorState): SceneNode | null => s.doc.nodes.find((n) => n.id === s.selectedId) ?? null;
