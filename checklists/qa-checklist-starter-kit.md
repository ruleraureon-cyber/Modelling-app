# QA checklist: starter kit (`starter/`)

Results for the starter kit itself, recorded on 2026-12-03 on branch `feature/starter-kit`. The blank template for projects is [qa-checklist.md](qa-checklist.md).

**Test environment:** Linux cloud container, Node 22.23, production build (`next build` + `next start`), Playwright 1.63 with headless Chromium. WebGL ran on **SwiftShader (CPU emulation)**, so the engine always picked the `low` tier unless `?quality=` forced another. No real phones, tablets, GPUs, Safari or Firefox were available.

| # | Check | Result | Notes |
| --- | --- | --- | --- |
| 1 | Production build passes | ✅ Pass | `npm run build`: all 4 routes (`/`, `/_not-found`, `/robots.txt`, `/sitemap.xml`) static. Also verified on a fresh project made by `npm run new-project` (install, typecheck, lint, 67 unit tests, build). |
| 2 | TypeScript check passes | ✅ Pass | `tsc --noEmit`, `strict: true`. |
| 3 | Lint passes | ✅ Pass | ESLint 10 with `eslint-config-next` (core-web-vitals, TypeScript, React Compiler rules): 0 errors, 0 warnings. |
| 4 | All navigation links work | ✅ Pass | Header anchors, mobile menu (opens, links visible, closes on Escape/selection), skip link. Mobile menu checked at 320 and 390 px. |
| 5 | Every button does what it says | ✅ Pass | Browser tests click every viewer control (Exploded view, Blueprint, Auto-rotate, Slow motion, Reset view, each part) and assert the resulting state and `aria-pressed`. Controls are not rendered when 3D is unavailable. |
| 6 | Every form validates, submits, and shows success/error states | ✅ Pass (demo mode) | Empty submit → field errors, focus on first invalid field; invalid email on blur; loading state ("Sending…", disabled) observed with a delayed request; server-validated success message; form reset. Server-side validation unit-tested. **Not tested:** real delivery (no webhook configured; the error path for "not connected" is implemented but not exercised in a browser). |
| 7 | Interactive features (incl. 3D controls) work by mouse, touch and keyboard | ✅ Mouse, keyboard · ⚠️ touch emulated only | Keyboard: Tab reaches the viewer; arrows, Enter, E, B, Escape tested. Mouse: drag rotates, click inspects a part. Touch: pages ran with `hasTouch`/`isMobile` emulation at 320/390 px; swipe-to-rotate was **not** tested on a real touchscreen. |
| 8 | Responsive at 320 / 390 / 768 / 1024 / 1440 px, no horizontal scroll | ✅ Pass | Overflow checked at each width at the top, mid-page and the form, with the 3D controls panel open, and with the mobile menu open. Visual check of phone and desktop screenshots. |
| 9 | 3D runs smoothly; GPU resources disposed; pixel ratio capped | ✅ Logic verified · ⚠️ smoothness not measurable here | Pixel ratio cap tested (DPR 3 → 2 on high). Loop stops when the tab is hidden, when the canvas is off-screen, and when nothing moves (0 rAF calls). Disposal unit-tested (tracker, `disposeObject`, exploded-view cleanup). **Not tested:** frame rate on real GPUs/phones; GPU memory over long sessions. |
| 10 | WebGL failure fallback shows all essential content | ✅ Pass | Tested with WebGL removed from the browser and with `?webgl=off`: poster image loads, notice shown, no canvas, no controls, all headings and the form present. Also tested with JavaScript disabled (content and poster server-rendered). |
| 11 | No browser console errors | ✅ Pass | No console errors, page errors or failed requests while scrolling through every cue. Remaining console **warnings**: `THREE.Clock` deprecation from React Three Fiber 9 internals, and SwiftShader "GPU stall due to ReadPixels" driver messages (test environment only). |
| 12 | No broken images or assets | ✅ Pass | Any HTTP ≥ 400 fails the rendering test; poster, OG image, GLB and Draco decoder served. |
| 13 | Accessibility | ✅ Automated pass · ⚠️ manual screen-reader test not done | Lighthouse accessibility 100. Semantic landmarks, one `h1`, labelled fields with `aria-invalid`/`aria-describedby`, focus styles, status live regions, viewer has an accessible name and instructions. Reduced motion tested (no auto-rotate, no easing, idle loop, instant reveals). Contrast ratios noted in `tokens.css`. **Not tested:** VoiceOver/NVDA/TalkBack by a person. |
| 14 | Metadata | ✅ Pass | Title, description, canonical, Open Graph and Twitter tags, `robots.txt`, `sitemap.xml` tested. Defaults to `noindex` + `Disallow: /` until `NEXT_PUBLIC_SITE_INDEXABLE=true` (by design, so Lighthouse SEO shows 69: "page is blocked from indexing"). JSON-LD helpers unit-tested (omit unconfirmed fields, escape `<`); the demo deliberately publishes no structured data because it is fictional. |
| 15 | Loading and error states | ✅ Pass | Poster shows until the first rendered frame; fallback on unsupported WebGL, on errors inside the 3D tree (error boundary) and on GPU context loss (handler implemented; context loss itself **not** simulated in tests). Form loading/error/success covered in #6. |
| 16 | Core Web Vitals / Lighthouse on a throttled mobile profile | ⚠️ Partly measured | Lighthouse 12, default mobile throttling, SwiftShader: Performance 66, FCP 0.8 s, LCP 2.8 s, CLS 0, TBT 6.7 s. With `?webgl=off`: Performance 94, TBT 150 ms. Profiling shows the blocking time is ~2.8 s of native GL work inside the CPU-emulated GPU; the engine's own JavaScript is ~200 ms. **Must be re-measured on real devices** before any project's Gate 2. |

## Automated test inventory

- `npm test`: 67 Vitest unit tests: camera framing maths (fit and screen-space placement at 5 aspect ratios), cue interpolation and easing, scroll-to-cue mapping, shared clock and frame loop (priority order, slow motion, demand-driven, pause/resume), GSAP timelines on the shared clock, a guard that no file other than the frame loop calls `requestAnimationFrame`/`setInterval` or uses `useFrame`, quality tiers and adaptive downgrade, pixel-ratio caps, WebGL detection and fallback reasons, exploded-view separation/stagger/exact restore/highlight/blueprint/dispose, procedural geometry and textures, material library and disposal, meshopt GLB decoding, form validation, JSON-LD.
- `npm run test:e2e`: 20 Playwright checks (listed by name in `starter/tests/e2e/demo.spec.ts`).
- `npm run test:scripts` (repo root): 2 tests for `new-project`.

## What could not be tested here

Real phones and tablets, real GPUs (frame rate, thermal behaviour, memory), Safari and Firefox, real touch gestures, screen readers operated by a person, GPU context loss, and real form delivery to a webhook.
