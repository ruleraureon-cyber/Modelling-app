# 3D website starter kit

The tested foundation every website built with `/build-3d-website` starts from: a Next.js (App Router, TypeScript strict, Tailwind) app with a persistent full-screen 3D engine (Three.js + React Three Fiber), site foundations (layout, navigation, sections, forms, SEO, design tokens) and a demo page that exercises every engine feature.

Don't build sites in this folder. Create a project from it:

```bash
# from the repository root
npm run new-project -- harbour-hotel --name "Harbour Hotel"
cd projects/harbour-hotel/site && npm install && npm run dev
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run typecheck` · `npm run lint` | TypeScript (strict) · ESLint (Next + React Compiler rules) |
| `npm test` | Vitest unit tests for the engine logic, forms and SEO helpers |
| `npm run test:e2e` | Playwright browser checks against the production build (builds first; reuses a server already on port 3100) |
| `npm run check` | typecheck + lint + unit tests + build |
| `npm run optimise:glb -- in.glb public/models/out.glb` | Meshopt-compress a GLB for the web |
| `npm run demo:poster -- http://localhost:3000` | Re-render the WebGL-fallback poster and Open Graph image from a running site |
| `npm run demo:assets` | Rebuild the demo's compressed GLB (`public/demo/knob.glb`) |

`npm install` also copies the Draco decoder into `public/draco/` (postinstall), so compressed models decode from your own domain.

Copy `.env.example` to `.env.local` and set the values (site URL, indexing switch, form webhook).

## Folder map

```
src/
  app/                 routes: layout, demo page, sitemap.ts, robots.ts, globals.css
  config/site.ts       site name, URL, nav, routes, OG image (owner-confirmed facts only)
  styles/tokens.css    DESIGN TOKENS: the one file to edit to re-skin a project
  components/
    layout/            SkipLink, SiteHeader, MobileNav, SiteFooter
    sections/Section   content sections layered above the canvas (with camera cue + reveal)
    forms/             Field components, ContactForm (validation, loading/error/success)
    seo/JsonLd         structured-data tag
  lib/
    forms/             shared validation, contact schema, server action, webhook delivery
    seo/               buildMetadata(), JSON-LD builders (Organization, LocalBusiness, Product)
  engine/              the 3D engine (below)
  demo/                the demo object, cues and stage: DELETE in a real project
tests/unit/            Vitest
tests/e2e/             Playwright
scripts/               decoders, GLB optimiser, poster capture, demo assets
```

## Engine architecture

```
EngineProvider (one per page)
 ├─ SharedClock      one clock; every animation subscribes with a priority
 ├─ FrameLoop        the ONLY requestAnimationFrame loop; demand-driven; paused when the tab is hidden
 ├─ Store            UI state (status, tier, cue position, exploded, blueprint, selection, ...)
 ├─ ExplodedView     parts registry: original transforms, separation, highlight, blueprint
 └─ frame            per-frame shared values (pose, camera, bounds, viewport)

<Stage>              fixed full-screen layer; SSR poster image; detects WebGL; picks a quality tier;
 │                   lazy-loads the canvas (next/dynamic, ssr:false); fallback notice; viewer input
 └─ EngineCanvas     R3F <Canvas frameloop="never">: rendering is driven by the shared clock
     ├─ RenderDriver     renders on the clock (last), compiles shaders async, adaptive quality
     ├─ CameraRig        cue pose + auto-rotate + user orbit + inspect → damped → screen-space framing
     ├─ StudioLighting   key (soft shadows), fill, rim, strip (RectArea) lights, procedural env map, shadow floor
     └─ ModelSlot        your model; measures bounds; click-to-inspect / hover via raycasting
<ScrollCues>         section positions → cue position (event-driven, no polling)
<SectionReveals>     [data-reveal] content eases in on the clock (visible without JS / reduced motion)
<ViewerControls>     real toggles: exploded, blueprint, auto-rotate, slow motion, reset, inspect part
```

Clock order each frame: input → scroll/cue director → animations (GSAP timelines) → exploded view → camera → lights → section reveals → **render** → labels. A unit test fails the build if any file other than `frame-loop.ts` calls `requestAnimationFrame`/`setInterval`, or anything uses R3F's `useFrame`.

| Module | Purpose |
| --- | --- |
| `core/clock.ts`, `core/frame-loop.ts` | Shared clock (time scale = slow motion) and the single demand-driven RAF loop with pause reasons (`hidden`, `offscreen`, `context-lost`). |
| `core/gsap-clock.ts` | `createClockTimeline(gsap, clock)`: GSAP timelines detached from GSAP's ticker and driven by the shared clock. |
| `core/quality.ts` | Tiers `low/medium/high` from device capability; pixel-ratio caps (1 / 1.5 / 2); `AdaptiveQuality` steps down on sustained low FPS; `?quality=` override. |
| `core/capabilities.ts` | WebGL detection (WebGL2/1, renderer, software rendering); `?webgl=off` forces the fallback. |
| `core/dispose.ts` | `disposeObject()` and `ResourceTracker`: every imperatively created GPU resource is freed on unmount. |
| `camera/framing.ts` | Screen-space framing: fit a bounding sphere into a rectangle of the screen, placed at an NDC position, for any aspect ratio. |
| `camera/cues.ts` | Camera cues (one per section), portrait variants, eased interpolation, shortest-arc angles. |
| `materials/` | PBR library (`metal`, `brushedMetal`, `glass`, `ceramic`, `fabric`, `plastic`) with procedural normal/roughness maps (no downloads); tier-aware glass. |
| `geometry/` | `extrudeBevelled`, `roundedRectShape`, `latheProfile` (smoothed), `tubeThrough`, `parametricSurface`, `customGeometry`, `createInstancedMesh`, `ringTransforms`. |
| `loaders/gltf.ts` | Shared GLTFLoader with Draco (`/draco/`) + meshopt; cached `loadGLB()`. |
| `exploded/` | `ExplodedView` (store/restore transforms, staggered separation, highlight, blueprint edges) and HTML `PartLabels`. |
| `interaction/` | Drag/keyboard input (`touch-action: pan-y` keeps page scroll on phones) and the controls panel. |

### Accessibility and robustness built in

- Content is server-rendered HTML above the canvas; nothing essential lives in the canvas.
- No WebGL, WebGL disabled, a crash in the 3D tree, or a lost GPU context → poster image + notice; controls are hidden (no fake controls).
- The viewer is a focusable group with an accessible name and instructions: arrows rotate, +/− zoom, Enter inspects the next part, E exploded, B blueprint, R/Esc reset. Every action is also a button in the controls panel.
- `prefers-reduced-motion`: no auto-rotation, camera jumps to cues without easing, reveals are instant, the loop idles.
- Rendering stops completely while the tab is hidden and whenever nothing is moving.

## Customising for a project

1. **Tokens**: edit `src/styles/tokens.css` (colours with contrast notes, fonts, type scale, spacing, radius). Engine accent colours (`--color-blueprint`, `--color-highlight`) are read from here too. To use a web font, load it with `next/font` in `app/layout.tsx` and point `--font-sans`/`--font-display` at it.
2. **Site facts**: `src/config/site.ts`: name, URL, nav, routes. Only confirmed facts; mark unknowns "TO CONFIRM".
3. **Model**: replace `src/demo/DemoObject.tsx` with your model component. Build it from components; give each component `name="<part id>"` and register them:
   ```tsx
   const root = useRef<Group>(null);
   const lib = useMaterialLibrary();           // disposed automatically
   useRegisterParts(root, PARTS, ready);        // PARTS: { id, label, description, direction, distance, order }[]
   return <group ref={root}>…<group name="lid">…</group>…</group>;
   ```
   For a GLB: `npm run optimise:glb`, put it in `public/models/`, load with `loadGLB(url)`.
4. **Cues**: one `CameraCue` per section in a `cues.ts`; frames are screen-space (`x`, `y` in −1..1; `width`, `height` as screen fractions), with a `portraitFrame` for phones. Add `exploded`, `blueprint`, `light`, `autoRotate` per cue.
5. **Page**: wrap the page in `<EngineProvider cues={cues}>`, add your `<Stage Model={…} poster={…} label="…">` (from a small client component), `<ScrollCues/>`, `<SectionReveals/>`, sections `<Section cue="…">`, and `<ViewerControls/>` if the experience needs them. To keep one canvas across several routes, move the provider and stage into `app/layout.tsx`.
6. **Poster**: after the model is final, run `npm run demo:poster` (rename the output if you like) so the fallback image matches the real model.
7. **Lighting**: tweak `DEFAULT_RIG` in `engine/lighting/rig.ts` or pass `rig` to `<Stage>`.
8. **Forms**: copy the contact pattern (schema → server action → form). Set `FORM_WEBHOOK_URL` or replace `lib/forms/deliver.ts` with the integration the owner chooses. Remove `demo` from `<ContactForm>`.
9. **SEO**: `buildMetadata()` per page; add JSON-LD with `<JsonLd data={localBusinessJsonLd({...})}/>` using only confirmed facts; set `NEXT_PUBLIC_SITE_INDEXABLE=true` in production only after Gate 2.
10. **Remove the demo**: delete `src/demo/`, `public/demo/`, `scripts/build-demo-knob.mjs` and the demo-specific Playwright checks (keep the generic ones: errors, fallback, keyboard, reduced motion, overflow, hidden-tab).
11. Decide honestly whether the business needs 3D at all (master prompt, phase 3). Without it, don't render `<Stage>`; the rest of the kit still applies.

## Known limits

- Headless tests render WebGL on the CPU (SwiftShader), so they prove behaviour, not GPU performance. Measure on real phones and laptops.
- `THREE.Clock` deprecation warning in the console comes from React Three Fiber 9 internals (harmless; not from this code).
- The adaptive quality tier lowers pixel ratio, shadows and strip lights live; materials keep the tier they were created with until the model remounts.
