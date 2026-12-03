/**
 * Public API of the 3D engine. Pages import from "@/engine".
 * (Pure helpers can be imported from their modules directly in tests.)
 */
export { EngineProvider, useEngine, useEngineState, useClock, usePartsVersion } from "./react/context";
export { Stage, type StageProps } from "./react/Stage";
export { ScrollCues } from "./scroll/ScrollCues";
export { SectionReveals } from "./scroll/SectionReveals";
export { ViewerControls } from "./interaction/ViewerControls";
export { useRegisterParts, useMaterialLibrary, useResourceTracker, type PartDef } from "./react/hooks";
export type { CameraCue } from "./camera/cues";
export { ClockPriority } from "./core/clock";
