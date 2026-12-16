/**
 * Per-frame scene direction, as clock subscribers (no React renders):
 *  - cue director: scroll position -> target pose
 *  - exploded driver: smooths the exploded amount, toggles blueprint
 */
import { poseAtPosition } from "../camera/cues";
import { ClockPriority } from "../core/clock";
import { damp } from "../core/math";
import type { Engine } from "./context";

export function attachDirector(engine: Engine): () => void {
  const { clock, store, exploded, frame, loop, cues } = engine;
  let blueprintOn = false;

  const offPose = clock.subscribe(() => {
    frame.pose = poseAtPosition(cues, store.get().cuePosition, frame.aspect);
  }, ClockPriority.scroll);

  const offExplode = clock.subscribe(({ delta }) => {
    const s = store.get();
    const target = Math.max(frame.pose.exploded, s.exploded ? 1 : 0);
    const next = s.reducedMotion || Math.abs(target - frame.exploded) < 0.001 ? target : damp(frame.exploded, target, 3.5, delta);
    if (next !== frame.exploded) {
      frame.exploded = next;
      exploded.setProgress(next);
      if (next !== target) loop.invalidate();
    }
    const wantBlueprint = s.blueprint || frame.pose.blueprint >= 0.5;
    if (wantBlueprint !== blueprintOn) {
      blueprintOn = wantBlueprint;
      exploded.setBlueprint(wantBlueprint);
      document.documentElement.toggleAttribute("data-blueprint", wantBlueprint);
    }
  }, ClockPriority.exploded);

  const offHighlight = store.subscribe((s, prev) => {
    if (s.selectedPart !== prev.selectedPart || s.hoveredPart !== prev.hoveredPart) {
      exploded.highlight(s.selectedPart ?? s.hoveredPart);
    }
  });

  return () => {
    offPose();
    offExplode();
    offHighlight();
    document.documentElement.removeAttribute("data-blueprint");
  };
}
