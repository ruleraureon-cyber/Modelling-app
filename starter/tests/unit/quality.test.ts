import { describe, expect, it } from "vitest";
import { AdaptiveQuality, clampPixelRatio, pickQualityTier, qualityOverride, stepTier, type DeviceProfile } from "@/engine/core/quality";
import { detectWebGL, isWebGLForcedOff } from "@/engine/core/capabilities";

const desktop: DeviceProfile = { devicePixelRatio: 2, hardwareConcurrency: 10, deviceMemory: 8, isMobile: false, webgl2: true, maxTextureSize: 16384, softwareRenderer: false };

describe("quality tiers", () => {
  it("picks high for a capable desktop, medium for a mid laptop", () => {
    expect(pickQualityTier(desktop)).toBe("high");
    expect(pickQualityTier({ ...desktop, hardwareConcurrency: 4, deviceMemory: 8 })).toBe("medium");
  });
  it("is conservative on phones", () => {
    expect(pickQualityTier({ ...desktop, isMobile: true, hardwareConcurrency: 8, deviceMemory: 6 })).toBe("medium");
    expect(pickQualityTier({ ...desktop, isMobile: true, hardwareConcurrency: 4, deviceMemory: 3 })).toBe("low");
  });
  it("drops to low for software rendering, save-data, WebGL1, low memory", () => {
    expect(pickQualityTier({ ...desktop, softwareRenderer: true })).toBe("low");
    expect(pickQualityTier({ ...desktop, saveData: true })).toBe("low");
    expect(pickQualityTier({ ...desktop, webgl2: false })).toBe("low");
    expect(pickQualityTier({ ...desktop, deviceMemory: 2 })).toBe("low");
  });
  it("caps the pixel ratio per tier", () => {
    expect(clampPixelRatio(3, "high")).toBe(2);
    expect(clampPixelRatio(3, "medium")).toBe(1.5);
    expect(clampPixelRatio(3, "low")).toBe(1);
    expect(clampPixelRatio(1, "high")).toBe(1);
    expect(clampPixelRatio(NaN, "high")).toBe(1);
  });
  it("steps within bounds", () => {
    expect(stepTier("low", -1)).toBe("low");
    expect(stepTier("high", 1)).toBe("high");
    expect(stepTier("medium", -1)).toBe("low");
  });
  it("reads ?quality= overrides", () => {
    expect(qualityOverride("?quality=low")).toBe("low");
    expect(qualityOverride("?quality=ultra")).toBeNull();
  });
});

describe("adaptive quality", () => {
  it("steps down after a window of slow frames, then not again until the next window", () => {
    const aq = new AdaptiveQuality("high", { window: 1 });
    let change: string | null = null;
    for (let i = 0; i < 30; i++) change = aq.sample(1 / 25) ?? change; // 25fps for > 1s
    expect(change).toBe("medium");
    expect(aq.tier).toBe("medium");
  });
  it("does nothing at a healthy frame rate and ignores long pauses", () => {
    const aq = new AdaptiveQuality("high", { window: 1 });
    for (let i = 0; i < 120; i++) expect(aq.sample(1 / 60)).toBeNull();
    expect(aq.sample(3)).toBeNull();
    expect(aq.tier).toBe("high");
  });
  it("only upgrades when allowed and never above the ceiling", () => {
    const aq = new AdaptiveQuality("low", { window: 1, allowUpgrade: true, ceiling: "medium" });
    for (let i = 0; i < 200; i++) aq.sample(1 / 120);
    expect(aq.tier).toBe("medium");
  });
});

/** Fake documents for WebGL detection. */
function fakeDoc(opts: { webgl2?: boolean; webgl1?: boolean; renderer?: string; throws?: boolean }) {
  let lost = false;
  const gl = {
    MAX_TEXTURE_SIZE: 0x0d33,
    getParameter: (p: number) => (p === 0x0d33 ? 8192 : p === 0x9246 ? opts.renderer : null),
    getExtension: (name: string) =>
      name === "WEBGL_debug_renderer_info" ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : name === "WEBGL_lose_context" ? { loseContext: () => (lost = true) } : null,
  };
  return {
    doc: {
      createElement: () => ({
        getContext: (type: string) => {
          if (opts.throws) throw new Error("boom");
          if (type === "webgl2") return opts.webgl2 ? gl : null;
          return opts.webgl1 ? gl : null;
        },
      }),
    },
    wasLost: () => lost,
  };
}

describe("WebGL detection and fallback", () => {
  it("reports unsupported (=> static fallback) when no context can be created", () => {
    const r = detectWebGL(fakeDoc({}).doc);
    expect(r.supported).toBe(false);
    expect(r.reason).toMatch(/WebGL/);
  });
  it("reports unsupported when getContext throws", () => {
    expect(detectWebGL(fakeDoc({ throws: true }).doc).supported).toBe(false);
  });
  it("reports unsupported on the server (no document)", () => {
    expect(detectWebGL(undefined).supported).toBe(false);
  });
  it("detects WebGL2, renderer, texture size, and frees the probe context", () => {
    const f = fakeDoc({ webgl2: true, renderer: "ANGLE (Apple M2)" });
    const r = detectWebGL(f.doc);
    expect(r).toMatchObject({ supported: true, webgl2: true, maxTextureSize: 8192, softwareRenderer: false });
    expect(f.wasLost()).toBe(true);
  });
  it("falls back to WebGL1 and flags software renderers", () => {
    const r = detectWebGL(fakeDoc({ webgl1: true, renderer: "Google SwiftShader" }).doc);
    expect(r).toMatchObject({ supported: true, webgl2: false, softwareRenderer: true });
  });
  it("honours ?webgl=off", () => {
    expect(isWebGLForcedOff("?webgl=off")).toBe(true);
    expect(isWebGLForcedOff("?x=1")).toBe(false);
  });
});
