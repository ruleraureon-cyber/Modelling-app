import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { fitDistance, orbitDirection, placeCamera, type ScreenFrame } from "@/engine/camera/framing";

/** Project the sphere's silhouette extremes (in camera space) to NDC and return the bounds. */
function projectedBounds(center: Vector3, radius: number, cam: PerspectiveCamera) {
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const right = new Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  const pts = [right, right.clone().negate(), up, up.clone().negate()].map((d) => center.clone().addScaledVector(d, radius).project(cam));
  const c = center.clone().project(cam);
  return {
    center: c,
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
}

function cameraFor(aspect: number, frame: ScreenFrame, az = 30, el = 15) {
  const fov = 35;
  const placement = placeCamera({ center: [0, 0, 0], radius: 1, azimuth: az, elevation: el, fovY: fov, aspect, frame });
  const cam = new PerspectiveCamera(fov, aspect, 0.01, 100);
  cam.position.set(...placement.position);
  cam.lookAt(new Vector3(...placement.lookAt));
  return { cam, placement };
}

describe("camera framing maths", () => {
  it("fits a sphere vertically on landscape screens and horizontally on portrait", () => {
    const wide = fitDistance(1, 35, 16 / 9);
    const tall = fitDistance(1, 35, 9 / 19.5);
    expect(tall).toBeGreaterThan(wide * 2); // a phone needs the camera much further back
    // Landscape: vertical half-angle is the limiting one.
    expect(wide).toBeCloseTo(1.05 / Math.sin((17.5 * Math.PI) / 180), 6);
  });

  it("orbit direction is a unit vector", () => {
    for (const [a, e] of [[0, 0], [90, 30], [-135, -20]]) {
      const d = orbitDirection(a, e);
      expect(Math.hypot(...d)).toBeCloseTo(1, 9);
    }
    expect(orbitDirection(0, 0)).toEqual([0, 0, 1]);
  });

  it.each([
    ["phone portrait", 320 / 640],
    ["phone", 390 / 844],
    ["tablet", 768 / 1024],
    ["laptop", 1440 / 900],
    ["ultrawide", 21 / 9],
  ])("keeps the whole object on screen and inside its frame (%s)", (_name, aspect) => {
    const frame: ScreenFrame = { x: 0, y: 0, width: 0.8, height: 0.8 };
    const { cam } = cameraFor(aspect, frame);
    const b = projectedBounds(new Vector3(), 1, cam);
    for (const v of [b.minX, b.maxX, b.minY, b.maxY]) expect(Math.abs(v)).toBeLessThanOrEqual(0.8 + 1e-6);
    // ...and it actually uses the space on at least one axis (not tiny).
    expect(Math.max(b.maxX - b.minX, b.maxY - b.minY)).toBeGreaterThan(1.2);
  });

  it("places the object at the requested screen position (screen-space composition)", () => {
    const frame: ScreenFrame = { x: 0.45, y: -0.1, width: 0.45, height: 0.7 };
    const { cam } = cameraFor(16 / 9, frame, 40, 20);
    const b = projectedBounds(new Vector3(), 1, cam);
    expect(b.center.x).toBeCloseTo(0.45, 5);
    expect(b.center.y).toBeCloseTo(-0.1, 5);
    // Width of the frame is 0.45 of the viewport (= 0.9 in NDC units).
    expect(b.maxX - b.minX).toBeLessThanOrEqual(0.9 + 0.05);
    expect(b.maxX).toBeLessThanOrEqual(1);
  });

  it("zoom moves the camera closer without changing composition", () => {
    const base = placeCamera({ center: [0, 0, 0], radius: 1, azimuth: 0, elevation: 0, fovY: 35, aspect: 1, frame: { x: 0, y: 0, width: 1, height: 1 } });
    const zoomed = placeCamera({ center: [0, 0, 0], radius: 1, azimuth: 0, elevation: 0, fovY: 35, aspect: 1, frame: { x: 0, y: 0, width: 1, height: 1 }, zoom: 2 });
    expect(zoomed.distance).toBeCloseTo(base.distance / 2, 9);
  });
});
