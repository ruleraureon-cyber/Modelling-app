import { Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS } from "@/model/shapes";
import { SHAPE_KINDS } from "@/model/types";
import { buildGeometry } from "@/three/geometry";
import { exportSTL } from "@/three/export";

describe("shape geometry", () => {
  it.each(SHAPE_KINDS)("builds %s with sensible bounds", (kind) => {
    const g = buildGeometry(kind, DEFAULT_PARAMS[kind] as never);
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new Vector3());
    expect(g.getAttribute("position").count).toBeGreaterThan(3);
    expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0.5);
    expect(Math.max(size.x, size.y, size.z)).toBeLessThan(2.1);
  });
  it("rounded box keeps its outer size", () => {
    const g = buildGeometry("roundedBox", { width: 2, height: 1, depth: 0.5, radius: 0.1 });
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.x - b.min.x).toBeCloseTo(2, 2);
    expect(b.max.y - b.min.y).toBeCloseTo(1, 2);
    expect(b.max.z - b.min.z).toBeCloseTo(0.5, 2);
  });
});

describe("export", () => {
  it("writes a binary STL of visible objects only, without helpers", () => {
    const root = new Group();
    const box = new Mesh(buildGeometry("box", DEFAULT_PARAMS.box), new MeshStandardMaterial());
    const hidden = new Mesh(buildGeometry("sphere", DEFAULT_PARAMS.sphere), new MeshStandardMaterial());
    hidden.visible = false;
    const helper = new Mesh(buildGeometry("plane", DEFAULT_PARAMS.plane), new MeshStandardMaterial());
    helper.userData.helper = true;
    root.add(box, hidden, helper);
    const blob = exportSTL(root);
    // Binary STL: 80-byte header + uint32 count + 50 bytes per triangle. A box = 12 triangles.
    expect(blob.size).toBe(84 + 12 * 50);
  });
});
