"use client";
/**
 * Camera controller. Combines (in this order): the scroll cue pose, idle
 * auto-rotation, the user's orbit offsets, and part inspection; then damps the
 * camera toward that target on the shared clock and frames the model in
 * screen space. Return-to-hero is simply the cue pose taking over again.
 */
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { ClockPriority } from "../core/clock";
import { damp, dampAngle } from "../core/math";
import { placeCamera, type Vec3 } from "./framing";
import { useEngine } from "../react/context";

const AUTO_ROTATE_DEG_PER_SEC = 6;
const LAMBDA = 3.2;

export function CameraRig() {
  const engine = useEngine();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);

  useEffect(() => {
    engine.setFrame({ aspect: size.width / Math.max(size.height, 1), viewport: { width: size.width, height: size.height } });
  }, [engine, size.width, size.height]);

  useEffect(() => {
    const { clock, store, frame, loop, exploded } = engine;
    engine.setFrame({ camera });
    let auto = 0;
    let first = true;
    const cur = { az: 0, el: 0, x: 0, y: 0, w: 1, h: 1, fov: 35, zoom: 1, cx: 0, cy: 0, cz: 0, r: 1 };
    const anchor = new Vector3();

    const off = clock.subscribe(({ delta, rawDelta }) => {
      const s = store.get();
      const pose = frame.pose;
      const portrait = frame.aspect < 0.9;

      // Idle auto-rotate (never with reduced motion, while inspecting or dragging).
      const rotating = s.autoRotate && !s.reducedMotion && !s.selectedPart && !frame.dragging && pose.autoRotate > 0.01;
      if (rotating) auto += AUTO_ROTATE_DEG_PER_SEC * pose.autoRotate * delta;

      // Target: blend between assembled and exploded bounds so parts stay in frame.
      const e = frame.exploded;
      const b = frame.bounds;
      const xb = frame.explodedBounds;
      const baseR = b.radius + (xb.radius - b.radius) * e;
      let center: Vec3 = [0, 1, 2].map((i) => b.center[i] + (xb.center[i] - b.center[i]) * e + pose.targetOffset[i] * baseR) as Vec3;
      let radius = baseR;
      let { x, y, width: w, height: h } = pose.frame;
      if (s.selectedPart && exploded.anchor(s.selectedPart, anchor)) {
        // Inspect: centre the part, give it most of the free side of the screen.
        center = [anchor.x, anchor.y, anchor.z];
        radius = frame.bounds.radius * 0.45;
        if (portrait) {
          x = 0;
          y = 0.35;
          w = 0.8;
          h = 0.4;
        } else {
          w = Math.min(w, 0.45);
          h = Math.min(h, 0.6);
        }
      }
      const tAz = pose.azimuth + auto + s.orbit.azimuth;
      const tEl = Math.max(-25, Math.min(60, pose.elevation + s.orbit.elevation));

      const snap = first || s.reducedMotion;
      const k = (c: number, t: number) => (snap ? t : damp(c, t, LAMBDA, rawDelta * (s.slowMotion ? 0.25 : 1)));
      const before = JSON.stringify(cur);
      cur.az = snap ? tAz : dampAngle(cur.az, tAz, LAMBDA * 1.5, delta);
      cur.el = k(cur.el, tEl);
      cur.x = k(cur.x, x);
      cur.y = k(cur.y, y);
      cur.w = k(cur.w, w);
      cur.h = k(cur.h, h);
      cur.fov = k(cur.fov, pose.fov);
      cur.zoom = k(cur.zoom, s.orbit.zoom);
      cur.cx = k(cur.cx, center[0]);
      cur.cy = k(cur.cy, center[1]);
      cur.cz = k(cur.cz, center[2]);
      cur.r = k(cur.r, radius);
      first = false;

      const p = placeCamera({
        center: [cur.cx, cur.cy, cur.cz],
        radius: cur.r,
        azimuth: cur.az,
        elevation: cur.el,
        fovY: cur.fov,
        aspect: frame.aspect,
        frame: { x: cur.x, y: cur.y, width: cur.w, height: cur.h },
        zoom: cur.zoom,
      });
      camera.position.set(...p.position);
      camera.lookAt(p.lookAt[0], p.lookAt[1], p.lookAt[2]);
      if (Math.abs(camera.fov - cur.fov) > 1e-4 || Math.abs(camera.aspect - frame.aspect) > 1e-4) {
        camera.fov = cur.fov;
        camera.aspect = frame.aspect;
        camera.updateProjectionMatrix();
      }
      camera.near = Math.max(0.01, p.distance - cur.r * 6);
      camera.far = p.distance + cur.r * 10;
      camera.updateProjectionMatrix();

      // Keep animating until settled (values stop changing meaningfully).
      const settled = !rotating && JSON.stringify(roundAll(cur)) === JSON.stringify(roundAll(JSON.parse(before)));
      if (!settled) loop.invalidate();
    }, ClockPriority.camera);

    return () => {
      off();
      engine.setFrame({ camera: null });
    };
  }, [engine, camera]);

  return null;
}

function roundAll(o: Record<string, number>) {
  const r: Record<string, number> = {};
  for (const k in o) r[k] = Math.round(o[k] * 2000) / 2000;
  return r;
}
