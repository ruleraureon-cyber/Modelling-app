import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/ContactForm";
import { Section } from "@/components/sections/Section";
import { DemoStage } from "@/demo/DemoStage";
import { demoCues } from "@/demo/cues";
import { EngineProvider, ScrollCues, SectionReveals, ViewerControls } from "@/engine";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Starter kit demo",
  description: "A demo of the 3D starter kit: scroll-driven camera cues, PBR materials, studio lighting, exploded and blueprint views, with a static fallback.",
  path: "/",
});

/**
 * STARTER KIT DEMO PAGE. Every block below exercises an engine feature using a
 * fictional demo object. Projects replace this page (and src/demo/) entirely.
 */
export default function DemoPage() {
  return (
    <EngineProvider cues={demoCues}>
      <DemoStage />
      <ScrollCues />
      <SectionReveals />
      <main id="main" tabIndex={-1} className="stage-content">
        <Section id="hero" cue="hero" align="start" labelledBy="hero-title">
          <p className="eyebrow">Starter kit demo · not a real product</p>
          <h1 id="hero-title">A persistent 3D stage under real HTML</h1>
          <p className="text-muted">
            This page shows what every project built with the system starts from. The lantern is a fictional object modelled entirely in code. Scroll to move the camera through
            its cues; drag, click or use the keyboard to explore it.
          </p>
          <p>
            <a className="btn btn-primary" href="#materials">
              Start the tour
            </a>
          </p>
        </Section>

        <Section id="materials" cue="materials" align="end" labelledBy="materials-title">
          <p className="eyebrow">Materials &amp; light</p>
          <h2 id="materials-title">Physically based finishes</h2>
          <p className="text-muted">
            Ceramic with clear-coat, glass with real transmission, anisotropic brushed metal, polished metal and woven fabric with sheen. Reflections come from a procedural
            studio environment, lit by key, fill, rim and strip lights with soft shadows.
          </p>
          <ul className="grid gap-1 text-step--1 text-muted">
            <li>Normal and roughness maps generated in the browser: no texture downloads.</li>
            <li>Low-power devices get cheaper glass and no shadows, automatically.</li>
          </ul>
        </Section>

        <Section id="construction" cue="construction" align="start" labelledBy="construction-title">
          <p className="eyebrow">Exploded view</p>
          <h2 id="construction-title">Built from logical components</h2>
          <p className="text-muted">
            Each part moves along its own direction, in order, and returns exactly to where it started. Parts are lathed profiles, bevelled extrusions, curved tubes, a parametric
            surface, instanced screws and a compressed GLB model.
          </p>
        </Section>

        <Section id="blueprint" cue="blueprint" align="end" labelledBy="blueprint-title">
          <p className="eyebrow">Blueprint mode</p>
          <h2 id="blueprint-title">See how it is made</h2>
          <p className="text-muted">Materials switch to edges and outlines, with every component labelled. Turn it on any time from the 3D controls or with the B key.</p>
        </Section>

        <Section id="inspect" cue="inspect" align="start" labelledBy="inspect-title">
          <p className="eyebrow">Try it</p>
          <h2 id="inspect-title">Inspect any part</h2>
          <p className="text-muted">
            Open <strong>3D controls</strong> (bottom right) to toggle the exploded view, blueprint, auto-rotation and slow motion, or pick a part to inspect. On a keyboard, Tab to
            the 3D view and use the arrow keys, Enter, E, B and R. On touch screens, swipe sideways on the object to rotate it.
          </p>
        </Section>

        <Section id="contact" cue="contact" align="start" plain labelledBy="contact-title">
          <p className="eyebrow">Forms</p>
          <h2 id="contact-title">Contact form pattern</h2>
          <ContactForm demo />
        </Section>
      </main>
      <ViewerControls />
    </EngineProvider>
  );
}
