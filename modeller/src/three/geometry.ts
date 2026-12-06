import { BoxGeometry, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from "three";
import { extrudeBevelled, roundedRectShape } from "@/engine/geometry/procedural";
import type { ShapeKind, ShapeParams } from "@/model/types";

/** Build the three.js geometry for a shape. `detail` (0.5..1) scales segment counts. */
export function buildGeometry<K extends ShapeKind>(kind: K, params: ShapeParams[K], detail = 1): BufferGeometry {
  const seg = (n: number) => Math.max(8, Math.round(n * detail));
  switch (kind) {
    case "box": {
      const p = params as ShapeParams["box"];
      return new BoxGeometry(p.width, p.height, p.depth);
    }
    case "roundedBox": {
      const p = params as ShapeParams["roundedBox"];
      const r = Math.min(p.radius, p.width / 2 - 1e-3, p.height / 2 - 1e-3, p.depth / 2 - 1e-3);
      const bevel = Math.max(0, r);
      const shape = roundedRectShape(Math.max(p.width - bevel * 2, 1e-3), Math.max(p.height - bevel * 2, 1e-3), Math.max(r - bevel, 0) + 1e-4);
      return extrudeBevelled(shape, { depth: p.depth, bevel, bevelSegments: 5, curveSegments: 8 });
    }
    case "sphere": {
      const p = params as ShapeParams["sphere"];
      return new SphereGeometry(p.radius, seg(48), seg(32));
    }
    case "cylinder": {
      const p = params as ShapeParams["cylinder"];
      return new CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, seg(48));
    }
    case "cone": {
      const p = params as ShapeParams["cone"];
      return new ConeGeometry(p.radius, p.height, seg(48));
    }
    case "torus": {
      const p = params as ShapeParams["torus"];
      return new TorusGeometry(p.radius, Math.min(p.tube, p.radius), seg(24), seg(64));
    }
    case "plane": {
      const p = params as ShapeParams["plane"];
      const g = new PlaneGeometry(p.width, p.depth);
      g.rotateX(-Math.PI / 2);
      return g;
    }
  }
  throw new Error(`Unknown shape ${String(kind)}`);
}
