import { describe, expect, it } from "vitest";
import { emptyDoc, HISTORY_LIMIT, initialState, reducer, selectedNode, type Action, type EditorState } from "@/model/document";
import { fileBaseName, parseProject, serializeProject } from "@/model/serialize";
import { deleteProject, lastProjectId, listProjects, loadProject, saveProject, type KeyValueStore } from "@/model/storage";

const run = (actions: Action[], s: EditorState = initialState()) => actions.reduce(reducer, s);

describe("editing", () => {
  it("adds shapes resting on the grid, with unique names, and selects them", () => {
    const s = run([
      { type: "add", kind: "box", id: "a" },
      { type: "add", kind: "box", id: "b" },
      { type: "add", kind: "sphere", id: "c" },
    ]);
    expect(s.doc.nodes.map((n) => n.name)).toEqual(["Box", "Box 2", "Sphere"]);
    expect(s.doc.nodes[0].position).toEqual([0, 0.5, 0]);
    expect(s.doc.nodes[2].position[1]).toBe(0.5);
    expect(s.selectedId).toBe("c");
    expect(s.doc.nodes[0].material.color).not.toBe(s.doc.nodes[1].material.color);
  });

  it("updates, duplicates and removes", () => {
    let s = run([
      { type: "add", kind: "torus", id: "t" },
      { type: "update", id: "t", patch: { position: [1, 2, 3], params: { tube: 0.3 }, material: { kind: "glass" } } },
      { type: "duplicate", id: "t", newId: "t2" },
    ]);
    const [t, copy] = s.doc.nodes;
    expect(t.params).toEqual({ radius: 0.5, tube: 0.3 });
    expect(t.material.kind).toBe("glass");
    expect(copy.name).toBe("Torus copy");
    expect(copy.position).toEqual([1.5, 2, 3.5]);
    expect(s.selectedId).toBe("t2");
    s = reducer(s, { type: "remove", id: "t2" });
    expect(s.doc.nodes).toHaveLength(1);
    expect(s.selectedId).toBeNull();
  });

  it("no-op edits do not create undo steps", () => {
    const s = run([{ type: "add", kind: "box", id: "a" }]);
    const same = reducer(s, { type: "update", id: "a", patch: { position: [0, 0.5, 0] } });
    expect(same).toBe(s);
    expect(reducer(s, { type: "remove", id: "missing" })).toBe(s);
  });

  it("undo and redo restore exact documents; a new edit clears redo", () => {
    const s1 = run([{ type: "add", kind: "box", id: "a" }]);
    const s2 = reducer(s1, { type: "update", id: "a", patch: { scale: [2, 2, 2] } });
    const u = reducer(s2, { type: "undo" });
    expect(u.doc).toBe(s1.doc);
    const r = reducer(u, { type: "redo" });
    expect(r.doc).toBe(s2.doc);
    const branched = reducer(u, { type: "update", id: "a", patch: { name: "Base" } });
    expect(branched.future).toEqual([]);
    expect(reducer(initialState(), { type: "undo" })).toEqual(initialState());
  });

  it("undo clears a selection whose object no longer exists", () => {
    const s = run([{ type: "add", kind: "box", id: "a" }, { type: "undo" }]);
    expect(s.doc.nodes).toHaveLength(0);
    expect(s.selectedId).toBeNull();
    expect(selectedNode(s)).toBeNull();
  });

  it("caps history length", () => {
    let s = initialState();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) s = reducer(s, { type: "add", kind: "box", id: `b${i}` });
    expect(s.past).toHaveLength(HISTORY_LIMIT);
  });

  it("selection is not an undo step and ignores unknown ids", () => {
    const s = run([{ type: "add", kind: "box", id: "a" }, { type: "select", id: null }]);
    expect(s.past).toHaveLength(1);
    expect(reducer(s, { type: "select", id: "nope" })).toBe(s);
  });
});

describe("project files", () => {
  it("round-trips a project", () => {
    const s = run([
      { type: "add", kind: "roundedBox", id: "a" },
      { type: "update", id: "a", patch: { rotation: [10, 20, 30], material: { color: "#123456" } } },
      { type: "rename-project", name: "Desk lamp" },
    ]);
    const r = parseProject(serializeProject(s.doc));
    expect(r.ok && r.doc).toEqual(s.doc);
  });

  it("rejects things that are not projects, with clear messages", () => {
    expect(parseProject("not json")).toMatchObject({ ok: false, error: expect.stringMatching(/isn’t a Modeller project/) });
    expect(parseProject("{}")).toMatchObject({ ok: false });
    expect(parseProject(JSON.stringify({ format: "modeller-project", version: 9, nodes: [] }))).toMatchObject({ ok: false, error: expect.stringMatching(/newer version/) });
  });

  it("sanitises damaged or hostile files instead of crashing", () => {
    const text = JSON.stringify({
      format: "modeller-project",
      version: 1,
      name: "<b>x</b>",
      nodes: [
        { id: "a", kind: "box", params: { width: -5, height: "big", depth: 1e9 }, position: [1, "2", null], scale: [0, 0, 0], material: { kind: "lava", color: "red", roughness: 9 } },
        { id: "a", kind: "sphere" },
        { kind: "teapot" },
        42,
      ],
    });
    const r = parseProject(text);
    if (!r.ok) throw new Error(r.error);
    expect(r.doc.nodes).toHaveLength(2);
    const [box, sphere] = r.doc.nodes;
    expect(box.params).toEqual({ width: 0.01, height: 1, depth: 100 });
    expect(box.position).toEqual([1, 0, 0]); // valid parts kept, bad ones reset
    expect(box.scale).toEqual([0.001, 0.001, 0.001]);
    expect(box.material).toEqual({ kind: "plastic", color: "#4f86d9", roughness: 1 });
    expect(sphere.id).not.toBe(box.id);
    expect(r.warnings).toHaveLength(2);
  });

  it("makes safe file names", () => {
    expect(fileBaseName("Desk Lamp / v2!")).toBe("desk-lamp-v2");
    expect(fileBaseName("***")).toBe("model");
  });
});

describe("on-device storage", () => {
  const mem = (): KeyValueStore => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  };

  it("saves, lists newest first, loads and deletes", () => {
    const s = mem();
    const a = { ...emptyDoc("A") };
    const b = run([{ type: "add", kind: "cone", id: "c" }], { ...initialState(), doc: emptyDoc("B") }).doc;
    expect(saveProject("pa", a, s, 1)).toEqual({ ok: true });
    expect(saveProject("pb", b, s, 2)).toEqual({ ok: true });
    expect(listProjects(s).map((p) => [p.name, p.objects])).toEqual([["B", 1], ["A", 0]]);
    expect(lastProjectId(s)).toBe("pb");
    expect(loadProject("pb", s)).toEqual(b);
    deleteProject("pb", s);
    expect(listProjects(s).map((p) => p.id)).toEqual(["pa"]);
    expect(lastProjectId(s)).toBeNull();
  });

  it("reports a full or missing store instead of throwing", () => {
    const full: KeyValueStore = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); }, removeItem: () => {} };
    expect(saveProject("x", emptyDoc(), full)).toMatchObject({ ok: false, error: expect.stringMatching(/full/) });
    expect(saveProject("x", emptyDoc(), null)).toMatchObject({ ok: false });
    expect(loadProject("x", null)).toBeNull();
  });
});
