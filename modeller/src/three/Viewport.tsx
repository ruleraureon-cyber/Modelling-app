/**
 * The 3D viewport. Renders on demand only (when something changes), so the
 * phone's battery isn't drained while you think.
 *
 * Touch: one finger orbits, two fingers pinch-zoom and pan, tap selects,
 * drag the gizmo handles to move/rotate/scale.
 */
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import {
  BoxHelper,
  Color,
  GridHelper,
  MathUtils,
  PMREMGenerator,
  type Group,
  type Material,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Texture,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ResourceTracker } from "@/engine/core/dispose";
import { clampPixelRatio, QUALITY_SETTINGS, type QualityTier } from "@/engine/core/quality";
import { createMaterialLibrary, type MaterialLibrary } from "@/engine/materials/library";
import type { NodePatch } from "@/model/document";
import type { MaterialSpec, SceneNode, TransformMode, Vec3 } from "@/model/types";
import { buildGeometry } from "./geometry";

export interface ViewportApi {
  /** Root of the user's objects (for export). */
  modelRoot: Object3D | null;
  /** Frame all objects. */
  frameAll(): void;
}

interface Props {
  nodes: readonly SceneNode[];
  selectedId: string | null;
  mode: TransformMode;
  snap: boolean;
  tier: QualityTier;
  onSelect(id: string | null): void;
  onTransform(id: string, patch: NodePatch): void;
  apiRef: MutableRefObject<ViewportApi | null>;
}

const r2d = (r: number) => Math.round(MathUtils.radToDeg(r) * 1000) / 1000;
const round = (v: number) => Math.round(v * 10000) / 10000;

function setEnvironment(scene: Scene, env: Texture | null) {
  scene.environment = env;
}
function setBackground(scene: Scene, color: Color | null) {
  scene.background = color;
}

function Studio({ tier }: { tier: QualityTier }) {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    setEnvironment(scene, env);
    setBackground(scene, new Color("#15181d"));
    room.dispose();
    pmrem.dispose();
    invalidate();
    return () => {
      setEnvironment(scene, null);
      env.dispose();
    };
  }, [gl, scene, invalidate]);
  const grid = useMemo(() => {
    const g = new GridHelper(20, 40, "#4a5260", "#2a2f37");
    g.userData.helper = true;
    return g;
  }, []);
  useEffect(() => () => grid.dispose(), [grid]);
  const shadows = QUALITY_SETTINGS[tier].shadows;
  return (
    <>
      <hemisphereLight args={["#ffffff", "#30343a", 0.6]} />
      <directionalLight
        position={[4, 8, 5]}
        intensity={2}
        castShadow={shadows}
        shadow-mapSize={[QUALITY_SETTINGS[tier].shadowMapSize, QUALITY_SETTINGS[tier].shadowMapSize]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-radius={4}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-5, 3, -4]} intensity={0.8} />
      <primitive object={grid} />
      {shadows && (
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.001, 0]} receiveShadow userData={{ helper: true }}>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial transparent opacity={0.25} />
        </mesh>
      )}
    </>
  );
}

function NodeMesh({
  node,
  material,
  detail,
  registry,
  onTap,
}: {
  node: SceneNode;
  material: Material;
  detail: number;
  registry: Map<string, Mesh>;
  onTap(e: ThreeEvent<MouseEvent>, id: string): void;
}) {
  const geometry = useMemo(() => buildGeometry(node.kind, node.params, detail), [node.kind, node.params, detail]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const ref = useRef<Mesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    registry.set(node.id, m);
    return () => {
      registry.delete(node.id);
    };
  }, [registry, node.id]);
  const rot = node.rotation.map((d) => MathUtils.degToRad(d)) as Vec3;
  return (
    <mesh
      ref={ref}
      name={node.name}
      userData={{ nodeId: node.id }}
      geometry={geometry}
      material={material}
      position={node.position}
      rotation={rot}
      scale={node.scale}
      visible={node.visible}
      castShadow
      receiveShadow
      onClick={(e) => onTap(e, node.id)}
    />
  );
}

/** Materials are cached per spec and freed when no object uses them any more. */
function useMaterials(nodes: readonly SceneNode[], tier: QualityTier) {
  const { lib, tracker } = useMemo(() => {
    const tracker = new ResourceTracker();
    return { tracker, lib: createMaterialLibrary(tracker, tier) as MaterialLibrary };
  }, [tier]);
  const cache = useRef(new Map<string, Material>());
  useEffect(() => {
    const c = cache.current;
    return () => {
      c.clear();
      tracker.dispose();
    };
  }, [tracker]);
  const key = (m: MaterialSpec) => `${m.kind}|${m.color}|${m.roughness}`;
  const get = (m: MaterialSpec) => {
    const k = key(m);
    let mat = cache.current.get(k);
    if (!mat) {
      mat = lib.create(m.kind, { color: m.color, roughness: m.roughness });
      cache.current.set(k, mat);
    }
    return mat;
  };
  const used = new Set(nodes.map((n) => key(n.material)));
  useEffect(() => {
    for (const [k, mat] of cache.current) {
      if (!used.has(k)) {
        mat.dispose();
        cache.current.delete(k);
        tracker.untrack(mat);
      }
    }
  });
  return get;
}

function Editor({ nodes, selectedId, mode, snap, tier, onSelect, onTransform, apiRef }: Props) {
  const { gl, camera, scene, invalidate } = useThree();
  const registry = useMemo(() => new Map<string, Mesh>(), []);
  const root = useRef<Group>(null);
  const orbit = useRef<OrbitControls | null>(null);
  const gizmo = useRef<TransformControls | null>(null);
  const draggedAt = useRef(0);
  const getMaterial = useMaterials(nodes, tier);
  const detail = QUALITY_SETTINGS[tier].geometryDetail;
  const cb = useRef({ onSelect, onTransform });
  useEffect(() => {
    cb.current = { onSelect, onTransform };
  });

  // Orbit (one finger / left mouse), pinch + two-finger pan.
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = false;
    controls.target.set(0, 0.5, 0);
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 0.5;
    controls.maxDistance = 60;
    controls.addEventListener("change", () => invalidate());
    controls.update();
    orbit.current = controls;
    return () => controls.dispose();
  }, [camera, gl, invalidate]);

  // Move / rotate / scale gizmo.
  useEffect(() => {
    const tc = new TransformControls(camera, gl.domElement);
    const helper = tc.getHelper();
    helper.userData.helper = true;
    scene.add(helper);
    tc.setSize(matchMedia("(pointer: coarse)").matches ? 1.4 : 1);
    tc.addEventListener("change", () => invalidate());
    tc.addEventListener("dragging-changed", (e) => {
      const dragging = Boolean((e as unknown as { value: boolean }).value);
      if (orbit.current) orbit.current.enabled = !dragging;
      if (!dragging) {
        draggedAt.current = performance.now();
        const obj = tc.object;
        const id = obj?.userData.nodeId as string | undefined;
        if (obj && id) {
          cb.current.onTransform(id, {
            position: obj.position.toArray().map(round) as Vec3,
            rotation: [r2d(obj.rotation.x), r2d(obj.rotation.y), r2d(obj.rotation.z)],
            scale: obj.scale.toArray().map((v) => round(Math.max(v, 0.001))) as Vec3,
          });
        }
      }
    });
    gizmo.current = tc;
    return () => {
      tc.detach();
      scene.remove(helper);
      tc.dispose();
    };
  }, [camera, gl, scene, invalidate]);

  // Attach the gizmo to the selection, and outline it.
  useEffect(() => {
    const tc = gizmo.current;
    if (!tc) return;
    const mesh = selectedId ? registry.get(selectedId) : undefined;
    let box: BoxHelper | null = null;
    if (mesh && mesh.visible) {
      tc.attach(mesh);
      box = new BoxHelper(mesh, "#ffb547");
      box.userData.helper = true;
      scene.add(box);
      const update = () => box?.update();
      tc.addEventListener("objectChange", update);
      invalidate();
      return () => {
        tc.removeEventListener("objectChange", update);
        tc.detach();
        if (box) {
          scene.remove(box);
          box.geometry.dispose();
          (box.material as Material).dispose();
        }
        invalidate();
      };
    }
    tc.detach();
    invalidate();
  }, [selectedId, nodes, registry, scene, invalidate]);

  useEffect(() => {
    const tc = gizmo.current;
    if (!tc) return;
    tc.setMode(mode);
    tc.setTranslationSnap(snap ? 0.25 : null);
    tc.setRotationSnap(snap ? MathUtils.degToRad(15) : null);
    tc.setScaleSnap(snap ? 0.1 : null);
    invalidate();
  }, [mode, snap, invalidate]);

  useEffect(() => {
    apiRef.current = {
      get modelRoot() {
        return root.current;
      },
      frameAll() {
        const c = orbit.current;
        const visible = nodes.filter((n) => n.visible);
        if (!c) return;
        if (!visible.length) {
          c.target.set(0, 0.5, 0);
          camera.position.set(4, 3, 5);
        } else {
          const min = [Infinity, Infinity, Infinity];
          const max = [-Infinity, -Infinity, -Infinity];
          for (const n of visible) for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], n.position[i] - 1);
            max[i] = Math.max(max[i], n.position[i] + 1);
          }
          const center = min.map((v, i) => (v + max[i]) / 2) as Vec3;
          const size = Math.max(...max.map((v, i) => v - min[i]));
          const dir = camera.position.clone().sub(c.target).normalize();
          c.target.set(...center);
          camera.position.copy(c.target).addScaledVector(dir, size * 1.6 + 1);
        }
        c.update();
        invalidate();
      },
    };
  }, [apiRef, nodes, camera, invalidate]);

  const onTap = (e: ThreeEvent<MouseEvent>, id: string) => {
    if (e.delta > 6 || performance.now() - draggedAt.current < 250) return;
    e.stopPropagation();
    cb.current.onSelect(id);
  };

  // Re-render after every document change (demand rendering).
  useEffect(() => invalidate(), [nodes, selectedId, invalidate]);

  return (
    <>
      <Studio tier={tier} />
      <group
        ref={root}
        name="model"
        onPointerMissed={(e) => {
          if (e.type !== "click") return;
          if (performance.now() - draggedAt.current < 250 || gizmo.current?.axis) return;
          cb.current.onSelect(null);
        }}
      >
        {nodes.map((n) => (
          <NodeMesh key={n.id} node={n} material={getMaterial(n.material)} detail={detail} registry={registry} onTap={onTap} />
        ))}
      </group>
    </>
  );
}

export default function Viewport(props: Props) {
  const q = QUALITY_SETTINGS[props.tier];
  return (
    <Canvas
      frameloop="demand"
      dpr={clampPixelRatio(window.devicePixelRatio, props.tier)}
      shadows={q.shadows ? "percentage" : false}
      camera={{ fov: 45, near: 0.05, far: 500, position: [4, 3, 5] }}
      gl={{ antialias: q.antialias, powerPreference: "high-performance" }}
      onCreated={({ camera }) => (camera as PerspectiveCamera).lookAt(0, 0.5, 0)}
      aria-label="3D viewport"
      role="img"
    >
      <Editor {...props} />
    </Canvas>
  );
}
