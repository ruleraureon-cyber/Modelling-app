/**
 * Adaptive quality tiers. A tier is picked from device capability on start-up,
 * then AdaptiveQuality can step it down (or back up) from measured frame times.
 */

export type QualityTier = "low" | "medium" | "high";

export const TIERS: readonly QualityTier[] = ["low", "medium", "high"] as const;

export interface QualitySettings {
  /** Upper bound for renderer pixel ratio. */
  maxPixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  /** Real refraction (transmission) is costly: off on low. */
  transmission: boolean;
  /** Rect-area strip lights. */
  stripLights: boolean;
  /** Segments multiplier for procedural geometry. */
  geometryDetail: number;
  /** Size of procedural textures (px). */
  textureSize: number;
}

export const QUALITY_SETTINGS: Record<QualityTier, QualitySettings> = {
  low: {
    maxPixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    transmission: false,
    stripLights: false,
    geometryDetail: 0.5,
    textureSize: 128,
  },
  medium: {
    maxPixelRatio: 1.5,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    transmission: true,
    stripLights: true,
    geometryDetail: 0.75,
    textureSize: 256,
  },
  high: {
    maxPixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    transmission: true,
    stripLights: true,
    geometryDetail: 1,
    textureSize: 512,
  },
};

export interface DeviceProfile {
  devicePixelRatio: number;
  hardwareConcurrency?: number;
  /** navigator.deviceMemory (GB), Chromium only. */
  deviceMemory?: number;
  isMobile: boolean;
  webgl2: boolean;
  maxTextureSize: number;
  softwareRenderer: boolean;
  /** navigator.connection.saveData */
  saveData?: boolean;
}

/** Pick a starting tier from what the device reports. Conservative by design. */
export function pickQualityTier(p: DeviceProfile): QualityTier {
  if (p.softwareRenderer || p.saveData) return "low";
  if (!p.webgl2 || p.maxTextureSize < 4096) return "low";
  if (p.deviceMemory !== undefined && p.deviceMemory <= 2) return "low";
  const cores = p.hardwareConcurrency ?? 4;
  if (cores <= 2) return "low";
  if (p.isMobile) {
    // Phones: medium only for clearly capable devices.
    return cores >= 6 && (p.deviceMemory === undefined || p.deviceMemory >= 4) ? "medium" : "low";
  }
  if (cores >= 8 && (p.deviceMemory === undefined || p.deviceMemory >= 8)) return "high";
  return "medium";
}

export function clampPixelRatio(devicePixelRatio: number, tier: QualityTier): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(dpr, QUALITY_SETTINGS[tier].maxPixelRatio);
}

export function stepTier(tier: QualityTier, direction: -1 | 1): QualityTier {
  const i = TIERS.indexOf(tier) + direction;
  return TIERS[Math.min(TIERS.length - 1, Math.max(0, i))];
}

/** `?quality=low|medium|high` overrides detection (QA and screenshots). */
export function qualityOverride(search: string | undefined = globalThis.location?.search): QualityTier | null {
  if (!search) return null;
  const q = new URLSearchParams(search).get("quality");
  return q && (TIERS as readonly string[]).includes(q) ? (q as QualityTier) : null;
}

export interface AdaptiveQualityOptions {
  /** Seconds of rendering to average before deciding. */
  window?: number;
  /** Step down when the average FPS falls below this. */
  downgradeBelowFps?: number;
  /** Step up when the average FPS is above this (only if `allowUpgrade`). */
  upgradeAboveFps?: number;
  allowUpgrade?: boolean;
  /** Never go above this tier (the detected one, usually). */
  ceiling?: QualityTier;
}

/**
 * Feed it real frame deltas (only while continuously animating: idle gaps are
 * not frames). Returns a new tier when it decides to change, otherwise null.
 */
export class AdaptiveQuality {
  tier: QualityTier;
  private samples: number[] = [];
  private sampleTime = 0;
  private readonly o: Required<AdaptiveQualityOptions>;

  constructor(tier: QualityTier, options: AdaptiveQualityOptions = {}) {
    this.tier = tier;
    this.o = {
      window: options.window ?? 2,
      downgradeBelowFps: options.downgradeBelowFps ?? 40,
      upgradeAboveFps: options.upgradeAboveFps ?? 58,
      allowUpgrade: options.allowUpgrade ?? false,
      ceiling: options.ceiling ?? tier,
    };
  }

  sample(deltaSeconds: number): QualityTier | null {
    if (!(deltaSeconds > 0) || deltaSeconds > 0.5) return null; // ignore pauses
    this.samples.push(deltaSeconds);
    this.sampleTime += deltaSeconds;
    if (this.sampleTime < this.o.window) return null;
    const avg = this.sampleTime / this.samples.length;
    const fps = 1 / avg;
    this.samples = [];
    this.sampleTime = 0;
    let next: QualityTier = this.tier;
    if (fps < this.o.downgradeBelowFps) next = stepTier(this.tier, -1);
    else if (this.o.allowUpgrade && fps > this.o.upgradeAboveFps) next = stepTier(this.tier, 1);
    if (TIERS.indexOf(next) > TIERS.indexOf(this.o.ceiling)) next = this.o.ceiling;
    if (next === this.tier) return null;
    this.tier = next;
    return next;
  }
}

/** Read the device profile in the browser. */
export function readDeviceProfile(webgl: { webgl2: boolean; maxTextureSize: number; softwareRenderer: boolean }): DeviceProfile {
  const nav = (globalThis.navigator ?? {}) as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
    userAgentData?: { mobile?: boolean };
  };
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const isMobile = nav.userAgentData?.mobile ?? (coarse || /Mobi|Android|iPhone|iPad/i.test(nav.userAgent ?? ""));
  return {
    devicePixelRatio: globalThis.devicePixelRatio ?? 1,
    hardwareConcurrency: nav.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    isMobile,
    saveData: nav.connection?.saveData,
    ...webgl,
  };
}
