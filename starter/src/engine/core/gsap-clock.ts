/**
 * GSAP on the shared clock. A timeline created here is detached from GSAP's own
 * global ticker and advanced by the engine clock instead, so it is paused with
 * the tab, slowed by slow-motion and never runs a second animation loop.
 */
import type { gsap as GsapType } from "gsap";
import { ClockPriority, type SharedClock } from "./clock";

type Gsap = typeof GsapType;

export interface ClockTimeline {
  timeline: gsap.core.Timeline;
  /** Stop driving and kill the timeline. */
  dispose(): void;
}

export function createClockTimeline(
  gsapInstance: Gsap,
  clock: SharedClock,
  options: { vars?: gsap.TimelineVars; requestFrame?: () => void } = {},
): ClockTimeline {
  const timeline = gsapInstance.timeline({ ...options.vars, paused: true });
  // Detach from the global timeline: only our clock moves it.
  gsapInstance.globalTimeline.remove(timeline);
  let started = false;
  const unsubscribe = clock.subscribe(({ delta }) => {
    if (timeline.progress() >= 1 && started) return;
    started = true;
    timeline.time(timeline.time() + delta, false);
    if (timeline.progress() < 1) options.requestFrame?.();
  }, ClockPriority.animation);
  return {
    timeline,
    dispose() {
      unsubscribe();
      timeline.kill();
    },
  };
}
