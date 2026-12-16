/**
 * Procedural modelling helpers. Build objects from logical components using
 * real geometry APIs: bevelled extrusions, lathed profiles, curves, parametric
 * surfaces and hand-built BufferGeometry.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
  type ExtrudeGeometryOptions,
} from "three";

/** Rounded rectangle centred on the origin. */
export function roundedRectShape(width: number, height: number, radius: number): Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const x = -width / 2;
  const y = -height / 2;
  const s = new Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export interface BevelOptions {
  depth: number;
  bevel?: number;
  bevelSegments?: number;
  curveSegments?: number;
}

/** Extrude a shape along Z with a rounded bevel, centred on the origin. */
export function extrudeBevelled(shape: Shape, o: BevelOptions): ExtrudeGeometry {
  const bevel = o.bevel ?? Math.min(o.depth * 0.2, 0.05);
  const settings: ExtrudeGeometryOptions = {
    depth: Math.max(o.depth - bevel * 2, 0.0001),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: o.bevelSegments ?? 4,
    curveSegments: o.curveSegments ?? 16,
  };
  const g = new ExtrudeGeometry(shape, settings);
  g.center();
  g.computeVertexNormals();
  return g;
}

/**
 * Lathe a 2D profile [[radius, y], ...] around Y. With `smooth`, the profile is
 * first resampled through a Catmull-Rom curve for a soft silhouette.
 */
export function latheProfile(
  profile: ReadonlyArray<readonly [number, number]>,
  options: { segments?: number; smooth?: number } = {},
): LatheGeometry {
  let pts = profile.map(([r, y]) => new Vector2(r, y));
  if (options.smooth && pts.length > 2) {
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(p.x, p.y, 0)), false, "centripetal");
    pts = curve.getPoints(options.smooth).map((p) => new Vector2(Math.max(p.x, 0), p.y));
  }
  return new LatheGeometry(pts, options.segments ?? 64);
}

/** A tube following a smooth curve through `points`. */
export function tubeThrough(points: ReadonlyArray<readonly [number, number, number]>, radius: number, segments = 64, closed = false): TubeGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)), closed);
  return new TubeGeometry(curve, segments, radius, 12, closed);
}

/**
 * Custom BufferGeometry from raw arrays. Normals are computed when omitted.
 */
export function customGeometry(data: { positions: ArrayLike<number>; indices?: ArrayLike<number>; uvs?: ArrayLike<number>; normals?: ArrayLike<number> }): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(data.positions), 3));
  if (data.uvs) g.setAttribute("uv", new BufferAttribute(Float32Array.from(data.uvs), 2));
  if (data.indices) g.setIndex(Array.from(data.indices));
  if (data.normals) g.setAttribute("normal", new BufferAttribute(Float32Array.from(data.normals), 3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Parametric surface as custom BufferGeometry: `fn(u, v)` returns a point for
 * u, v in [0, 1]. Produces (slices+1)*(stacks+1) vertices and 6*slices*stacks indices.
 */
export function parametricSurface(
  fn: (u: number, v: number) => readonly [number, number, number],
  slices: number,
  stacks: number,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= stacks; j++) {
    const v = j / stacks;
    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      positions.push(...fn(u, v));
      uvs.push(u, v);
    }
  }
  const row = slices + 1;
  for (let j = 0; j < stacks; j++) {
    for (let i = 0; i < slices; i++) {
      const a = j * row + i;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return customGeometry({ positions, uvs, indices });
}
