import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from "three";
import { describe, expect, it, vi } from "vitest";
import { disposeObject, ResourceTracker } from "@/engine/core/dispose";
import { createInstancedMesh, ringTransforms } from "@/engine/geometry/instancing";
import { customGeometry, extrudeBevelled, latheProfile, parametricSurface, roundedRectShape } from "@/engine/geometry/procedural";
import { createMaterialLibrary } from "@/engine/materials/library";
import { brushedHeight, heightToNormal, roughnessData, weaveHeight } from "@/engine/materials/textures";

describe("procedural geometry", () => {
  it("builds a parametric surface with the expected topology", () => {
    const g = parametricSurface((u, v) => [u, v, Math.sin(u * Math.PI)], 8, 4);
    expect(g.getAttribute("position").count).toBe(9 * 5);
    expect(g.getIndex()!.count).toBe(6 * 8 * 4);
    expect(g.getAttribute("normal")).toBeDefined();
    expect(g.getAttribute("uv").count).toBe(45);
  });

  it("builds custom BufferGeometry with computed normals", () => {
    const g = customGeometry({ positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], indices: [0, 1, 2] });
    const n = g.getAttribute("normal");
    expect([n.getX(0), n.getY(0), n.getZ(0)]).toEqual([0, 0, 1]);
    expect(g.boundingSphere).not.toBeNull();
  });

  it("extrudes with a bevel, centred", () => {
    const g = extrudeBevelled(roundedRectShape(2, 1, 0.2), { depth: 0.5, bevel: 0.05 });
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.max.z - b.min.z).toBeCloseTo(0.5, 5);
    expect(b.max.x - b.min.x).toBeCloseTo(2 + 0.1, 5); // bevel grows the outline
    expect(Math.abs(b.max.x + b.min.x)).toBeLessThan(1e-6);
  });

  it("lathes a smoothed profile", () => {
    const g = latheProfile([[0, 0], [1, 0.2], [0.8, 1], [0, 1.2]], { segments: 16, smooth: 20 });
    expect(g.getAttribute("position").count).toBe(17 * 21);
  });

  it("instances many copies in one mesh", () => {
    const mesh = createInstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), ringTransforms(8, 1, 0));
    expect(mesh.count).toBe(8);
    const m = new (mesh.instanceMatrix.array.constructor as Float32ArrayConstructor)(16);
    m.set(mesh.instanceMatrix.array.slice(0, 16));
    expect(m[12]).toBeCloseTo(1, 6); // first instance at x = radius
  });
});

describe("procedural textures", () => {
  it("normal maps encode unit normals, flat height => straight up", () => {
    const flat = heightToNormal(new Float32Array(16).fill(0.5), 4);
    expect([flat[0], flat[1], flat[2], flat[3]]).toEqual([128, 128, 255, 255]);
    const n = heightToNormal(brushedHeight(32), 32, 2);
    for (let i = 0; i < n.length; i += 4) {
      const v = [n[i], n[i + 1], n[i + 2]].map((c) => (c / 255) * 2 - 1);
      expect(Math.hypot(...v)).toBeGreaterThan(0.97);
      expect(Math.hypot(...v)).toBeLessThan(1.03);
    }
  });
  it("is deterministic and in range", () => {
    expect(brushedHeight(16, 3)).toEqual(brushedHeight(16, 3));
    const w = weaveHeight(32, 8);
    expect(Math.min(...w)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...w)).toBeLessThanOrEqual(1);
    const r = roughnessData(16, 0.5, 0.2);
    expect(r.length).toBe(16 * 16 * 4);
  });
});

describe("material library and disposal", () => {
  it("creates every finish as a physical material and tracks resources", () => {
    const tracker = new ResourceTracker();
    const lib = createMaterialLibrary(tracker, "high");
    const kinds = ["metal", "brushedMetal", "glass", "ceramic", "fabric", "plastic"] as const;
    const mats = kinds.map((k) => lib.create(k));
    expect(mats.every((m) => m.type === "MeshPhysicalMaterial")).toBe(true);
    expect(mats[1].normalMap).toBeInstanceOf(Texture);
    expect(mats[2].transmission).toBe(1);
    expect(mats[3].clearcoat).toBe(1);
    expect(mats[4].sheen).toBe(1);
    const spies = mats.map((m) => vi.spyOn(m, "dispose"));
    expect(tracker.size).toBeGreaterThan(mats.length);
    tracker.dispose();
    expect(spies.every((s) => s.mock.calls.length === 1)).toBe(true);
    expect(tracker.size).toBe(0);
  });

  it("low tier glass avoids transmission", () => {
    const lib = createMaterialLibrary(new ResourceTracker(), "low");
    const glass = lib.create("glass");
    expect(glass.transmission).toBe(0);
    expect(glass.transparent).toBe(true);
  });

  it("disposeObject frees geometry, materials and textures once each", () => {
    const geo = new BoxGeometry();
    const tex = new Texture();
    const mat = new MeshStandardMaterial({ map: tex });
    const root = new Group();
    root.add(new Mesh(geo, mat), new Mesh(geo, mat));
    const g = vi.spyOn(geo, "dispose");
    const m = vi.spyOn(mat, "dispose");
    const t = vi.spyOn(tex, "dispose");
    disposeObject(root);
    expect([g.mock.calls.length, m.mock.calls.length, t.mock.calls.length]).toEqual([1, 1, 1]);
  });
});

describe("form validation and JSON-LD", async () => {
  const { validateField, validateForm } = await import("@/lib/forms/validation");
  const { contactSchema } = await import("@/lib/forms/contact-schema");
  const { localBusinessJsonLd, productJsonLd, serializeJsonLd } = await import("@/lib/seo/jsonld");

  it("validates the contact form like the server does", () => {
    expect(Object.keys(validateForm({}, contactSchema)).sort()).toEqual(["consent", "email", "message", "name"]);
    expect(validateField("not-an-email", contactSchema.email)).toMatch(/valid email/);
    expect(validateField("short", contactSchema.message)).toMatch(/at least 10/);
    expect(validateForm({ name: "A", email: "a@example.com", message: "Hello there, friend", consent: "on" }, contactSchema)).toEqual({});
  });

  it("omits unconfirmed facts instead of inventing them", () => {
    const lb = localBusinessJsonLd({ name: "X", url: "https://x.test", telephone: undefined, address: {} });
    expect(lb).toEqual({ "@context": "https://schema.org", "@type": "LocalBusiness", name: "X", url: "https://x.test" });
    const p = productJsonLd({ name: "Y", offer: { price: 10, priceCurrency: "GBP", availability: "InStock" } });
    expect(p.offers).toEqual({ "@type": "Offer", price: 10, priceCurrency: "GBP", availability: "https://schema.org/InStock" });
  });

  it("escapes < in serialised JSON-LD", () => {
    expect(serializeJsonLd(productJsonLd({ name: "</script><x>" }))).not.toContain("</script>");
  });
});
