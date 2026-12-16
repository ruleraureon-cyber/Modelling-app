"use client";
/**
 * Studio lighting: key (soft shadows), fill, rim, rect-area strip lights, a
 * procedural studio environment map for reflections (no HDRI download), and a
 * shadow-catcher floor. Light "mood" follows the active cue on the shared clock.
 */
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { PMREMGenerator, type Scene, type Texture, type AmbientLight, type DirectionalLight, type RectAreaLight } from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ClockPriority } from "../core/clock";
import { damp } from "../core/math";
import { QUALITY_SETTINGS } from "../core/quality";
import { useEngine, useEngineState } from "../react/context";
import { DEFAULT_RIG, type StudioRig } from "./rig";

/** Imperative scene setup kept outside the component (scene is owned by R3F). */
function applyEnvironment(scene: Scene, env: Texture | null, intensity: number) {
  scene.environment = env;
  scene.environmentIntensity = intensity;
}

let rectLibReady = false;
function ensureRectAreaLib() {
  if (rectLibReady) return;
  RectAreaLightUniformsLib.init();
  rectLibReady = true;
}

export function StudioLighting({ rig = DEFAULT_RIG }: { rig?: StudioRig }) {
  const engine = useEngine();
  const tier = useEngineState((s) => s.tier);
  const q = QUALITY_SETTINGS[tier];
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const key = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const fill = useRef<DirectionalLight>(null);
  const ambient = useRef<AmbientLight>(null);
  const strips = useRef<Array<RectAreaLight | null>>([]);
  const r = engine.frame.bounds.radius;
  const [cx, cy, cz] = engine.frame.bounds.center;

  if (q.stripLights) ensureRectAreaLib();

  // Environment map from a procedural room: reflections without network fetches.
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    applyEnvironment(scene, env, rig.environmentIntensity);
    room.dispose();
    pmrem.dispose();
    engine.loop.invalidate();
    return () => {
      applyEnvironment(scene, null, 1);
      env.dispose();
    };
  }, [gl, scene, rig.environmentIntensity, engine]);

  // Mood: scale key/rim by the cue's light value.
  useEffect(() => {
    let mood = 1;
    return engine.clock.subscribe(({ delta }) => {
      const target = engine.frame.pose.light;
      const next = engine.store.get().reducedMotion || Math.abs(target - mood) < 0.001 ? target : damp(mood, target, 3, delta);
      mood = next;
      if (key.current) key.current.intensity = rig.key.intensity * mood;
      if (rim.current) rim.current.intensity = rig.rim.intensity * (2 - mood);
      if (next !== target) engine.loop.invalidate();
    }, ClockPriority.lights);
  }, [engine, rig]);

  const shadowSize = q.shadowMapSize;
  const floorY = cy - r * 0.98;
  const scaled = useMemo(() => (p: [number, number, number]) => [cx + p[0] * r, cy + p[1] * r, cz + p[2] * r] as [number, number, number], [cx, cy, cz, r]);

  return (
    <>
      <ambientLight ref={ambient} intensity={rig.ambient} />
      <directionalLight
        ref={key}
        position={scaled(rig.key.position)}
        intensity={rig.key.intensity}
        color={rig.key.color}
        castShadow={q.shadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-r * 2}
        shadow-camera-right={r * 2}
        shadow-camera-top={r * 2}
        shadow-camera-bottom={-r * 2}
        shadow-camera-near={0.1}
        shadow-camera-far={r * 14}
      />
      <directionalLight ref={fill} position={scaled(rig.fill.position)} intensity={rig.fill.intensity} color={rig.fill.color} />
      <directionalLight ref={rim} position={scaled(rig.rim.position)} intensity={rig.rim.intensity} color={rig.rim.color} />
      {q.stripLights &&
        rig.strips.map((s, i) => (
          <rectAreaLight
            key={i}
            ref={(el) => {
              strips.current[i] = el;
              el?.lookAt(cx, cy, cz);
            }}
            position={scaled(s.position)}
            width={s.width * r}
            height={s.height * r}
            intensity={s.intensity}
            color={s.color}
          />
        ))}
      {q.shadows && (
        <mesh rotation-x={-Math.PI / 2} position={[cx, floorY, cz]} receiveShadow>
          <planeGeometry args={[r * 8, r * 8]} />
          <shadowMaterial transparent opacity={rig.shadowOpacity} />
        </mesh>
      )}
    </>
  );
}
