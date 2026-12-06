/**
 * Projects saved on the device (works in the iOS/Android web view and in a
 * browser). Every access is wrapped: storage can be unavailable or full, and
 * the app must keep working (the caller shows the returned error).
 */
import { parseProject, serializeProject } from "./serialize";
import type { ProjectDoc } from "./types";

const INDEX_KEY = "modeller:projects";
const PROJECT_KEY = (id: string) => `modeller:project:${id}`;
const LAST_KEY = "modeller:last";

export interface ProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  objects: number;
}

export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function store(): KeyValueStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function listProjects(s: KeyValueStore | null = store()): ProjectMeta[] {
  try {
    const raw = s?.getItem(INDEX_KEY);
    const list = raw ? (JSON.parse(raw) as ProjectMeta[]) : [];
    return Array.isArray(list) ? list.sort((a, b) => b.updatedAt - a.updatedAt) : [];
  } catch {
    return [];
  }
}

export function saveProject(id: string, doc: ProjectDoc, s: KeyValueStore | null = store(), now = Date.now()): { ok: true } | { ok: false; error: string } {
  if (!s) return { ok: false, error: "Storage isn’t available on this device, so the project can’t be saved here. Use Export → Project file instead." };
  try {
    s.setItem(PROJECT_KEY(id), serializeProject(doc));
    const list = listProjects(s).filter((p) => p.id !== id);
    list.unshift({ id, name: doc.name, updatedAt: now, objects: doc.nodes.length });
    s.setItem(INDEX_KEY, JSON.stringify(list));
    s.setItem(LAST_KEY, id);
    return { ok: true };
  } catch {
    return { ok: false, error: "The device storage is full, so the project couldn’t be saved. Export it as a file instead." };
  }
}

export function loadProject(id: string, s: KeyValueStore | null = store()): ProjectDoc | null {
  try {
    const raw = s?.getItem(PROJECT_KEY(id));
    if (!raw) return null;
    const r = parseProject(raw);
    return r.ok ? r.doc : null;
  } catch {
    return null;
  }
}

export function deleteProject(id: string, s: KeyValueStore | null = store()): void {
  try {
    s?.removeItem(PROJECT_KEY(id));
    s?.setItem(INDEX_KEY, JSON.stringify(listProjects(s).filter((p) => p.id !== id)));
    if (s?.getItem(LAST_KEY) === id) s.removeItem(LAST_KEY);
  } catch {
    /* ignore */
  }
}

export function lastProjectId(s: KeyValueStore | null = store()): string | null {
  try {
    return s?.getItem(LAST_KEY) ?? null;
  } catch {
    return null;
  }
}
