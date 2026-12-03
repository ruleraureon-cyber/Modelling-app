"use client";
/**
 * Section animation on the shared clock. Elements with `data-reveal` ease in
 * (opacity/translate via the --reveal CSS variable) when they enter the
 * viewport. Without JavaScript, or with reduced motion, content is simply
 * visible: the CSS default for --reveal is 1.
 */
import { useEffect } from "react";
import { ClockPriority } from "../core/clock";
import { damp } from "../core/math";
import { useEngine } from "../react/context";

export function SectionReveals() {
  const { clock, loop, store } = useEngine();

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const value = new Map<HTMLElement, number>();
    const target = new Map<HTMLElement, number>();
    // Read the media query directly: this effect can run before the provider's.
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => mq.matches || store.get().reducedMotion;

    for (const el of els) {
      const r = el.getBoundingClientRect();
      const visible = r.top < window.innerHeight && r.bottom > 0;
      const v = visible || reduced() ? 1 : 0;
      value.set(el, v);
      target.set(el, v);
      el.style.setProperty("--reveal", String(v));
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) target.set(e.target as HTMLElement, 1);
        loop.invalidate();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    els.forEach((el) => io.observe(el));

    const off = clock.subscribe(({ rawDelta }) => {
      let animating = false;
      for (const el of els) {
        const t = target.get(el) ?? 1;
        const cur = value.get(el) ?? 1;
        if (cur === t) continue;
        // Reveals use real time (not slow motion) so reading is never delayed.
        const next = reduced() || Math.abs(t - cur) < 0.002 ? t : damp(cur, t, 6, rawDelta);
        value.set(el, next);
        el.style.setProperty("--reveal", next.toFixed(3));
        if (next !== t) animating = true;
      }
      if (animating) loop.invalidate();
    }, ClockPriority.sections);

    return () => {
      io.disconnect();
      off();
      els.forEach((el) => el.style.removeProperty("--reveal"));
    };
  }, [clock, loop, store]);

  return null;
}
