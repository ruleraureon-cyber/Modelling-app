"use client";
/**
 * DEMO OBJECT — a fictional tabletop lantern, modelled procedurally to exercise
 * every engine feature. It is not a real product and is not tied to any
 * business; projects replace this file with their own model.
 *
 * Techniques used: lathe profiles (base, globe, cap), bevelled extrusion
 * (cage pillars), tube along a curve (handle, filament), parametric custom
 * BufferGeometry (reflector), instancing (screws, feet), a meshopt-compressed
 * GLB loaded through the optimised loader (knob), and the PBR library
 * (ceramic, glass, brushed metal, metal, fabric).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CylinderGeometry, SphereGeometry, type Group, type Mesh, type Object3D } from "three";
import { useMaterialLibrary, useRegisterParts, useResourceTracker, type PartDef } from "@/engine";
import { createInstancedMesh, ringTransforms } from "@/engine/geometry/instancing";
import { extrudeBevelled, latheProfile, parametricSurface, roundedRectShape, tubeThrough } from "@/engine/geometry/procedural";
import { loadGLB } from "@/engine/loaders/gltf";
import { disposeObject } from "@/engine/core/dispose";

export const DEMO_KNOB_URL = "/demo/knob.glb";

/** Logical components; each object below carries `name={id}`. */
const DEMO_PARTS: PartDef[] = [
  { id: "base", label: "Ceramic base", description: "Lathed ceramic with a clear-coat finish, a fabric band and four instanced feet.", direction: [0, -1, 0], distance: 0.55, order: 0 },
  { id: "globe", label: "Glass globe", description: "A lathed glass shell using physical transmission (cheaper transparency on low-power devices).", direction: [0, 0, 1], distance: 0.9, order: 1 },
  { id: "filament", label: "Filament", description: "A tube swept along a helical curve with an emissive warm finish.", direction: [1, 0.3, 0], distance: 0.9, order: 2 },
  { id: "cage", label: "Brushed cage", description: "Four bevelled extrusions in anisotropic brushed metal.", direction: [-1, 0, -0.4], distance: 0.85, order: 1 },
  { id: "cap", label: "Cap and reflector", description: "A lathed cap, a rippled parametric reflector and eight instanced screws.", direction: [0, 1, 0], distance: 0.55, order: 3 },
  { id: "handle", label: "Handle", description: "A polished metal tube following a smooth curve.", direction: [0, 1, 0], distance: 1.05, order: 4 },
  { id: "knob", label: "Knob (GLB)", description: "Loaded from a meshopt-compressed GLB file through the optimised loader.", direction: [1, -0.2, 0.4], distance: 0.7, order: 2 },
];

export function DemoObject() {
  const lib = useMaterialLibrary();
  const tracker = useResourceTracker();
  const root = useRef<Group>(null);
  const [knob, setKnob] = useState<Object3D | null>(null);
  // Parts register once the GLB has loaded (or failed), so the knob's meshes are included.
  const [knobSettled, setKnobSettled] = useState(false);

  const m = useMemo(
    () => ({
      ceramic: lib.create("ceramic", { color: "#cfc7b8", roughness: 0.55 }),
      glass: lib.create("glass"),
      brushed: lib.create("brushedMetal", { color: "#c4a777", repeat: 1 }),
      metal: lib.create("metal", { color: "#d7d9dc" }),
      fabric: lib.create("fabric", { color: "#3b4250" }),
      filament: lib.create("metal", { color: "#ffcf87", roughness: 0.3, emissive: "#ffb547", emissiveIntensity: 0.8 }),
      dark: lib.create("plastic", { color: "#1d2026" }),
    }),
    [lib],
  );

  const g = useMemo(() => {
    const t = <T extends { dispose(): void }>(x: T) => tracker.track(x);
    return {
      base: t(latheProfile([[0, 0], [0.62, 0], [0.66, 0.05], [0.6, 0.2], [0.5, 0.3], [0.48, 0.34], [0, 0.34]], { segments: 72, smooth: 48 })),
      band: t(new CylinderGeometry(0.565, 0.6, 0.12, 72, 1, true)),
      globe: t(latheProfile([[0.001, 0.0], [0.3, 0.02], [0.46, 0.35], [0.47, 0.6], [0.36, 0.95], [0.22, 1.08], [0.001, 1.1]], { segments: 72, smooth: 64 })),
      pillar: t(extrudeBevelled(roundedRectShape(0.06, 1.22, 0.03), { depth: 0.06, bevel: 0.012 })),
      cap: t(latheProfile([[0, 0.14], [0.36, 0.14], [0.5, 0.06], [0.52, 0], [0, 0]], { segments: 72, smooth: 32 })),
      // Rippled reflector dish: a parametric custom BufferGeometry.
      reflector: t(
        parametricSurface(
          (u, v) => {
            const a = u * Math.PI * 2;
            const r = 0.05 + v * 0.42;
            const y = -0.08 * v * v + 0.012 * Math.sin(a * 12) * v;
            return [Math.cos(a) * r, y, Math.sin(a) * r];
          },
          96,
          12,
        ),
      ),
      handle: t(tubeThrough([[-0.3, 0, 0], [-0.32, 0.25, 0], [0, 0.42, 0], [0.32, 0.25, 0], [0.3, 0, 0]], 0.025, 64)),
      filament: t(tubeThrough(Array.from({ length: 40 }, (_, i) => {
        const k = i / 39;
        const a = k * Math.PI * 6;
        return [Math.cos(a) * 0.06, 0.15 + k * 0.5, Math.sin(a) * 0.06] as [number, number, number];
      }), 0.008, 160)),
      stem: t(new CylinderGeometry(0.03, 0.05, 0.2, 24)),
      screw: t(new CylinderGeometry(0.022, 0.022, 0.02, 12)),
      foot: t(new SphereGeometry(0.05, 16, 12)),
    };
  }, [tracker]);

  // Instanced screws on the cap and feet under the base (one draw call each).
  const screws = useMemo(() => tracker.track(createInstancedMesh(g.screw, m.metal, ringTransforms(8, 0.42, 0.1))), [tracker, g, m]);
  const feet = useMemo(() => tracker.track(createInstancedMesh(g.foot, m.dark, ringTransforms(4, 0.48, -0.01, { scale: [1, 0.5, 1] }))), [tracker, g, m]);
  useEffect(() => {
    [screws, feet].forEach((x) => (x.castShadow = true));
  }, [screws, feet]);

  // Knob: an optimised GLB (meshopt-compressed) loaded through the engine loader.
  useEffect(() => {
    let cancelled = false;
    let scene: Object3D | null = null;
    loadGLB(DEMO_KNOB_URL)
      .then((gltf) => {
        if (cancelled) return;
        scene = gltf.scene.clone(true);
        scene.traverse((o) => {
          const mesh = o as Mesh;
          if (mesh.isMesh) {
            mesh.material = m.brushed;
            mesh.castShadow = true;
          }
        });
        setKnob(scene);
        setKnobSettled(true);
      })
      .catch(() => {
        // The model still works without the knob; nothing to show the visitor.
        if (!cancelled) setKnobSettled(true);
      });
    return () => {
      cancelled = true;
      if (scene) disposeObject(scene, { textures: false });
    };
  }, [m]);

  useRegisterParts(root, DEMO_PARTS, knobSettled);

  return (
    <group ref={root} position={[0, -0.75, 0]}>
      <group name="base">
        <mesh geometry={g.base} material={m.ceramic} castShadow receiveShadow />
        <mesh geometry={g.band} material={m.fabric} position={[0, 0.15, 0]} castShadow />
        <primitive object={feet} />
      </group>
      <mesh name="globe" geometry={g.globe} material={m.glass} position={[0, 0.34, 0]} />
      <group name="filament" position={[0, 0.34, 0]}>
        <mesh geometry={g.stem} material={m.metal} position={[0, 0.1, 0]} />
        <mesh geometry={g.filament} material={m.filament} />
      </group>
      <group name="cage">
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          return <mesh key={i} geometry={g.pillar} material={m.brushed} position={[Math.cos(a) * 0.53, 0.95, Math.sin(a) * 0.53]} rotation={[0, -a, 0]} castShadow />;
        })}
      </group>
      <group name="cap" position={[0, 1.55, 0]}>
        <mesh geometry={g.cap} material={m.brushed} castShadow />
        <mesh geometry={g.reflector} material={m.metal} position={[0, -0.005, 0]} />
        <primitive object={screws} />
      </group>
      <mesh name="handle" geometry={g.handle} material={m.metal} position={[0, 1.69, 0]} castShadow />
      <group name="knob" position={[0.62, 0.15, 0]} rotation={[0, 0, -Math.PI / 2]}>
        {knob && <primitive object={knob} />}
      </group>
    </group>
  );
}
