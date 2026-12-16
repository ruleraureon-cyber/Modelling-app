import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ExplodedView } from "@/engine/exploded/exploded-view";

function setup() {
  const root = new Group();
  const make = (name: string, pos: [number, number, number], rotY = 0) => {
    const g = new Group();
    g.name = name;
    g.position.set(...pos);
    g.rotation.y = rotY;
    g.scale.set(1, 2, 1);
    g.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: "red" })));
    root.add(g);
    return g;
  };
  const a = make("a", [0, 1, 0], 0.3);
  const b = make("b", [0, -1, 0]);
  const view = new ExplodedView({ stagger: 0.5 });
  view.register({ id: "a", label: "Top", object: a, direction: [0, 2, 0], distance: 3, order: 0 });
  view.register({ id: "b", label: "Bottom", object: b, direction: [0, -1, 0], distance: 2, order: 1 });
  return { root, a, b, view };
}

describe("exploded view", () => {
  it("separates parts along their normalised directions", () => {
    const { a, b, view } = setup();
    view.setProgress(1);
    expect(a.position.toArray()).toEqual([0, 4, 0]);
    expect(b.position.toArray()).toEqual([0, -3, 0]);
  });

  it("staggers parts by order", () => {
    const { view } = setup();
    expect(view.partProgress("a", 0.3)).toBeGreaterThan(0);
    expect(view.partProgress("b", 0.3)).toBe(0); // b starts at 0.5
    expect(view.partProgress("b", 1)).toBe(1);
  });

  it("restores the exact original transforms, even after other edits", () => {
    const { a, b, view } = setup();
    const before = [a, b].map((o) => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
    view.setProgress(0.73);
    a.rotation.x = 1.2; // e.g. an animation rotated a part
    b.scale.setScalar(5);
    view.restore();
    [a, b].forEach((o, i) => {
      expect(o.position.equals(before[i].p)).toBe(true);
      expect(o.quaternion.equals(before[i].q)).toBe(true);
      expect(o.scale.equals(before[i].s)).toBe(true);
    });
    expect(view.progress).toBe(0);
  });

  it("setProgress(0) also reassembles positions", () => {
    const { a, view } = setup();
    view.setProgress(1);
    view.setProgress(0);
    expect(a.position.equals(new Vector3(0, 1, 0))).toBe(true);
  });

  it("highlights a part with a cloned material and restores the original", () => {
    const { a, view } = setup();
    const mesh = a.children[0] as Mesh;
    const original = mesh.material;
    view.highlight("a");
    expect(mesh.material).not.toBe(original);
    expect((mesh.material as MeshStandardMaterial).emissive.getHexString()).toBe("ffb547");
    expect((original as MeshStandardMaterial).emissive.getHexString()).toBe("000000"); // original untouched
    view.highlight(null);
    expect(mesh.material).toBe(original);
  });

  it("blueprint mode swaps materials, adds edges, and restores everything", () => {
    const { a, b, view } = setup();
    const meshes = [a, b].map((g) => g.children[0] as Mesh);
    const originals = meshes.map((m) => m.material);
    view.setBlueprint(true);
    expect(meshes.every((m, i) => m.material !== originals[i])).toBe(true);
    expect(view.edgeCount).toBe(2);
    view.setBlueprint(false);
    expect(meshes.map((m) => m.material)).toEqual(originals);
    expect(view.edgeCount).toBe(0);
  });

  it("maps raycast hits back to parts, lists parts in order, gives label anchors", () => {
    const { a, view } = setup();
    expect(view.partOf(a.children[0])).toBe("a");
    expect(view.partOf(null)).toBeNull();
    expect(view.list().map((p) => p.id)).toEqual(["a", "b"]);
    const anchor = view.anchor("a")!;
    expect(anchor.y).toBeCloseTo(1, 5);
  });

  it("rejects duplicate ids and dispose restores originals", () => {
    const { a, view } = setup();
    expect(() => view.register({ id: "a", label: "x", object: a, direction: [1, 0, 0], distance: 1 })).toThrow();
    const mesh = a.children[0] as Mesh;
    const original = mesh.material;
    view.setBlueprint(true);
    view.dispose();
    expect(mesh.material).toBe(original);
  });
});
