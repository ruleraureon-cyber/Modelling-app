"use client";
/**
 * The WebGL canvas. Imported only on the client (next/dynamic, ssr: false) by
 * <Stage>, so three.js never runs on the server and never blocks first paint.
 */
import { Canvas } from "@react-three/fiber";
import { Component, useCallback, type ComponentType, type ReactNode } from "react";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three";
import { CameraRig } from "../camera/CameraRig";
import { clampPixelRatio, QUALITY_SETTINGS } from "../core/quality";
import { StudioLighting } from "../lighting/StudioLighting";
import type { StudioRig } from "../lighting/rig";
import { useEngine, useEngineState } from "./context";
import { ModelSlot } from "./ModelSlot";
import { RenderDriver } from "./RenderDriver";

export interface EngineCanvasProps {
  Model: ComponentType;
  rig?: StudioRig;
  onReady: () => void;
  onFail: (reason: string) => void;
}

class CanvasErrorBoundary extends Component<{ onError: (e: Error) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function EngineCanvas({ Model, rig, onReady, onFail }: EngineCanvasProps) {
  const engine = useEngine();
  const tier = useEngineState((s) => s.tier);
  const q = QUALITY_SETTINGS[tier];
  const dpr = clampPixelRatio(typeof window === "undefined" ? 1 : window.devicePixelRatio, tier);
  const onError = useCallback((e: Error) => onFail(e.message || "The 3D view failed to start"), [onFail]);

  return (
    <CanvasErrorBoundary onError={onError}>
      <Canvas
        // Rendering is driven by the shared clock (RenderDriver), not R3F's own loop.
        frameloop="never"
        dpr={dpr}
        shadows={q.shadows ? "percentage" : false}
        camera={{ fov: 35, near: 0.1, far: 100, position: [0, 0, 6] }}
        gl={{ antialias: q.antialias, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = SRGBColorSpace;
          gl.toneMapping = ACESFilmicToneMapping;
          gl.toneMappingExposure = 1;
          gl.setClearColor(0x000000, 0);
          const canvas = gl.domElement;
          canvas.addEventListener("webglcontextlost", (ev) => {
            ev.preventDefault();
            engine.loop.setPaused("context-lost", true);
            engine.store.set({ status: "lost" });
          });
          canvas.addEventListener("webglcontextrestored", () => {
            engine.loop.setPaused("context-lost", false);
            engine.store.set({ status: "ready" });
          });
        }}
        aria-hidden="true"
        tabIndex={-1}
      >
        <RenderDriver onFirstFrame={onReady} />
        <CameraRig />
        <StudioLighting rig={rig} />
        <ModelSlot>
          <Model />
        </ModelSlot>
      </Canvas>
    </CanvasErrorBoundary>
  );
}
