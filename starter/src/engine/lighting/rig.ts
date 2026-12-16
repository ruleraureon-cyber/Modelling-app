/**
 * Studio lighting rig definition (pure data). Positions are in model radii so
 * the same rig works for any object size. Projects tweak the look here.
 */
export interface LightDef {
  position: [number, number, number];
  intensity: number;
  color: string;
}

export interface StudioRig {
  key: LightDef & { castShadow: true };
  fill: LightDef;
  rim: LightDef;
  /** Tall thin rect-area lights that draw long highlights on metal/glass. */
  strips: Array<LightDef & { width: number; height: number }>;
  ambient: number;
  environmentIntensity: number;
  shadowOpacity: number;
}

export const DEFAULT_RIG: StudioRig = {
  key: { position: [2.5, 4, 3], intensity: 2.6, color: "#fff4e8", castShadow: true },
  fill: { position: [-3.5, 1.5, 2], intensity: 0.6, color: "#dfe8ff" },
  rim: { position: [-1, 3, -4], intensity: 2.2, color: "#ffffff" },
  strips: [
    { position: [3.2, 0.6, -0.6], intensity: 4, color: "#ffffff", width: 0.35, height: 4 },
    { position: [-3.2, 0.6, 0.8], intensity: 2.5, color: "#ffffff", width: 0.35, height: 4 },
  ],
  ambient: 0.08,
  environmentIntensity: 0.9,
  shadowOpacity: 0.28,
};
