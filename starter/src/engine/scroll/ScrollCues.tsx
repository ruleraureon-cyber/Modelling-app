"use client";
/**
 * Maps page scroll to the camera cue position. Sections opt in with
 * `data-cue="<cue id>"` (the <Section cue="..."> component does this).
 * Event-driven: no polling; every scroll/resize just invalidates one frame of
 * the shared loop, and the cue director reads the position on that frame.
 */
import { useEffect } from "react";
import { useEngine } from "../react/context";
import { cuePositionFromScroll } from "./progress";

export function ScrollCues() {
  const { cues, store, loop } = useEngine();

  useEffect(() => {
    let tops: number[] = [];
    const measure = () => {
      tops = cues.map((cue, i) => {
        const el = document.querySelector<HTMLElement>(`[data-cue="${cue.id}"]`);
        if (!el) return i === 0 ? 0 : (tops[i - 1] ?? 0);
        return el.getBoundingClientRect().top + window.scrollY;
      });
      update();
    };
    const update = () => {
      store.set({ cuePosition: cuePositionFromScroll(window.scrollY, window.innerHeight, tops) });
      loop.invalidate();
    };
    measure();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [cues, store, loop]);

  return null;
}
