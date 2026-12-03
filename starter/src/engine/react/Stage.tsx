"use client";
/**
 * <Stage>: the persistent full-screen 3D layer behind the page content.
 *
 * - Server render: a static poster image (so crawlers, no-JS visitors and the
 *   first paint all get a real picture of the object).
 * - Client: detects WebGL, picks a quality tier, then lazy-loads the canvas.
 *   If WebGL is missing, disabled (`?webgl=off`), fails, or the context is
 *   lost, the poster stays and a short notice explains why. Page content is
 *   plain HTML above this layer, so it is never affected.
 */
import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, type ComponentType } from "react";
import { detectWebGL, isWebGLForcedOff } from "../core/capabilities";
import { pickQualityTier, qualityOverride, readDeviceProfile } from "../core/quality";
import { PartLabels } from "../exploded/PartLabels";
import { KEY_HELP, useViewerInput } from "../interaction/useViewerInput";
import type { StudioRig } from "../lighting/rig";
import { useEngine, useEngineState } from "./context";

const EngineCanvas = dynamic(() => import("./EngineCanvas"), { ssr: false });

export interface StageProps {
  Model: ComponentType;
  /** Static image of the object: shown before load and as the WebGL fallback. */
  poster: { src: string; alt: string; width: number; height: number };
  /** Accessible name for the viewer, e.g. "3D model of the demo lantern". */
  label: string;
  rig?: StudioRig;
}

export function Stage({ Model, poster, label, rig }: StageProps) {
  const engine = useEngine();
  const status = useEngineState((s) => s.status);
  const reason = useEngineState((s) => s.fallbackReason);
  const webgl = useEngineState((s) => s.webgl);
  const viewer = useRef<HTMLDivElement>(null);

  const fail = useCallback(
    (why: string) => {
      engine.store.set({ status: "fallback", fallbackReason: why });
    },
    [engine],
  );
  const ready = useCallback(() => engine.store.set({ status: "ready" }), [engine]);

  useEffect(() => {
    if (isWebGLForcedOff()) {
      engine.store.set({ webgl: "unsupported" });
      return fail("3D is switched off for this visit (?webgl=off).");
    }
    const support = detectWebGL();
    if (!support.supported) {
      engine.store.set({ webgl: "unsupported" });
      return fail(support.reason ?? "WebGL is not available.");
    }
    const tier = qualityOverride() ?? pickQualityTier(readDeviceProfile(support));
    engine.store.set({ tier, webgl: "supported", status: "loading" });
  }, [engine, fail]);

  const canMount = webgl === "supported" && status !== "fallback";

  useViewerInput(engine, viewer, status === "ready");

  // Pause rendering whenever the stage is not on screen (scrolled away when a
  // project uses an in-flow stage, collapsed, display:none, ...).
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => engine.loop.setPaused("offscreen", !entry.isIntersecting));
    io.observe(el);
    return () => {
      io.disconnect();
      engine.loop.setPaused("offscreen", false);
    };
  }, [engine]);

  const unavailable = status === "fallback" || status === "lost";

  return (
    <div ref={stage} className="engine-stage" data-status={status}>
      <Image className="engine-poster" src={poster.src} alt={poster.alt} width={poster.width} height={poster.height} priority sizes="100vw" />
      <div
        ref={viewer}
        className="engine-viewer"
        role="group"
        aria-roledescription="3D viewer"
        aria-label={label}
        aria-describedby="engine-help"
        tabIndex={status === "ready" ? 0 : -1}
      >
        {canMount && <EngineCanvas Model={Model} rig={rig} onReady={ready} onFail={fail} />}
      </div>
      {status === "ready" && <PartLabels />}
      <p id="engine-help" className="sr-only">
        {KEY_HELP.map(([k, a]) => `${k}: ${a}`).join(". ")}. Drag to rotate. Click a part to inspect it.
      </p>
      {unavailable && (
        <p className="engine-notice" role="status">
          {status === "lost" ? "The 3D view was interrupted by the graphics driver; showing a still image." : "Interactive 3D isn’t available here, so you’re seeing a still image."}
          {reason ? <span className="sr-only"> ({reason})</span> : null}
        </p>
      )}
    </div>
  );
}
