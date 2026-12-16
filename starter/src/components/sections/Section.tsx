import type { ReactNode } from "react";

export interface SectionProps {
  id: string;
  /** Camera cue id to activate when this section scrolls into view. */
  cue?: string;
  /** Which side the content card sits on (keep the object visible on the other side). */
  align?: "start" | "end" | "center";
  /** Solid card background instead of translucent. */
  plain?: boolean;
  /** Ease the content in when it scrolls into view (shared-clock animation). */
  reveal?: boolean;
  labelledBy?: string;
  children: ReactNode;
}

/**
 * A page section layered above the 3D canvas. Server component: the content is
 * plain, indexable HTML. Empty areas pass pointer events through to the 3D view.
 */
export function Section({ id, cue, align = "start", plain, reveal = true, labelledBy, children }: SectionProps) {
  return (
    <section id={id} data-cue={cue} aria-labelledby={labelledBy} className={`section section--${align}${plain ? " section--plain" : ""}`}>
      <div className="section__inner">
        <div className="section__content" data-reveal={reveal ? "" : undefined}>
          {children}
        </div>
      </div>
    </section>
  );
}
