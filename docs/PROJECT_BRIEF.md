# Modelling app: what this repository is

This repository holds the owner's **Universal 3D Website Design & Engineering System**, a reusable way to build high-end websites with Claude Code, and every website built with it (under `projects/`).

## Decisions log

| Date | Decision |
| --- | --- |
| 2026-12-02 | Repository set up as the only home for this project. |
| 2026-12-02 | Saved the owner's master prompt, the `/build-3d-website` command, a brief template and approval/QA checklists. Websites built with it go in `projects/<slug>/` on a `site/<slug>` branch. |
| 2026-12-03 | Built the starter kit in `starter/` (Next.js 16.5 App Router with Cache Components, React 19.3, TypeScript strict, Tailwind 4, three r187, React Three Fiber 9, GSAP 3). Projects are created from it with `npm run new-project`. |
| 2026-12-03 | One shared clock and ONE demand-driven requestAnimationFrame loop drive rendering, camera, lights, exploded view, section reveals and GSAP timelines; R3F runs with `frameloop="never"`. A unit test enforces it. |
| 2026-12-03 | Scroll-to-cue mapping is our own event-driven tracker (the "equivalent" to ScrollTrigger the brief allows) so scroll never starts a second animation loop; GSAP is kept for timelines, driven by the shared clock. |
| 2026-12-03 | No HDRI downloads or texture files for the basics: studio reflections come from a procedural RoomEnvironment and finishes use generated normal/roughness maps. |
| 2026-12-03 | Defaults that protect the owner: `noindex` unless `NEXT_PUBLIC_SITE_INDEXABLE=true`; forms report "not connected" unless a webhook is configured (never fake success); WebGL fallback shows a poster rendered from the real model. |
| 2026-12-03 | The QA checklist template stays blank for projects; the starter kit's filled-in results are in `checklists/qa-checklist-starter-kit.md`. |
