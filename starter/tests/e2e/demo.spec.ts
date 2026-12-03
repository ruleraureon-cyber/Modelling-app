import { expect, test } from "@playwright/test";
import { COUNT_RAF, DISABLE_WEBGL, engine, rafCalls, setHidden, waitForStatus, watchErrors } from "./helpers";

test.describe("rendering", () => {
  test("demo renders the 3D view with no console errors or failed requests", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/");
    await waitForStatus(page, "ready");
    await expect(page.locator(".engine-viewer canvas")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Scroll through every section so every cue, material and the GLB load are exercised.
    for (const id of ["materials", "construction", "blueprint", "inspect", "contact"]) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
    }
    const snap = await engine(page);
    expect(snap!.frames).toBeGreaterThan(5);
    expect(snap!.state.cuePosition).toBeGreaterThan(4);
    expect(errors).toEqual([]);
  });

  test("scrolling drives the camera cues, exploded view and blueprint mode", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    await page.locator("#construction").scrollIntoViewIfNeeded();
    await expect(page.locator(".engine-label").first()).toHaveCSS("opacity", "1");
    await page.locator("#blueprint").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 200));
    await expect(page.locator("html")).toHaveAttribute("data-blueprint", "");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("html")).not.toHaveAttribute("data-blueprint", "");
  });

  test("pixel ratio is capped (device pixel ratio 3 -> at most 2 on the high tier)", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 3 });
    const page = await ctx.newPage();
    await page.goto("/?quality=high");
    await waitForStatus(page, "ready");
    const ratio = await page.locator(".engine-viewer canvas").evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth);
    expect(ratio).toBeLessThanOrEqual(2.01);
    expect(ratio).toBeGreaterThan(1.5);
    await ctx.close();
  });
});

test.describe("WebGL fallback", () => {
  for (const mode of ["no WebGL in the browser", "?webgl=off"] as const) {
    test(`shows the poster and all content (${mode})`, async ({ page }) => {
      const errors = watchErrors(page);
      if (mode === "no WebGL in the browser") await page.addInitScript(DISABLE_WEBGL);
      await page.goto(mode === "?webgl=off" ? "/?webgl=off" : "/");
      await waitForStatus(page, "fallback");
      await expect(page.locator(".engine-poster")).toBeVisible();
      expect(await page.locator(".engine-poster").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(page.getByRole("status").filter({ hasText: "Interactive 3D isn’t available" })).toBeVisible();
      await expect(page.locator(".engine-viewer canvas")).toHaveCount(0);
      // No fake controls in the fallback.
      await expect(page.getByRole("button", { name: "3D controls" })).toHaveCount(0);
      // Essential content is all there and usable.
      for (const h of ["A persistent 3D stage under real HTML", "Physically based finishes", "Built from logical components", "See how it is made", "Contact form pattern"]) {
        await expect(page.getByRole("heading", { name: h })).toBeAttached();
      }
      await expect(page.getByLabel("Email", { exact: true })).toBeEditable();
      expect(errors).toEqual([]);
    });
  }

  test("content is server-rendered (visible without JavaScript)", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".engine-poster")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contact form pattern" })).toBeAttached();
    await ctx.close();
  });
});

test.describe("controls", () => {
  test("keyboard: Tab reaches the 3D view; arrows, Enter, E, B, Escape work", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      await page.keyboard.press("Tab");
      found = await page.evaluate(() => document.activeElement?.classList.contains("engine-viewer") ?? false);
    }
    expect(found, "the 3D viewer is reachable with Tab").toBe(true);
    await expect(page.locator(".engine-viewer")).toHaveAccessibleName(/3D demo object/);

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    let s = (await engine(page))!.state;
    expect(s.orbit.azimuth).toBe(15);
    expect(s.orbit.elevation).toBe(10);

    await page.keyboard.press("Enter");
    expect((await engine(page))!.state.selectedPart).toBe("base");
    await page.keyboard.press("Enter");
    expect((await engine(page))!.state.selectedPart).not.toBe("base");

    await page.keyboard.press("e");
    await page.keyboard.press("b");
    s = (await engine(page))!.state;
    expect(s.exploded && s.blueprint).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("data-blueprint", "");

    await page.keyboard.press("Escape");
    s = (await engine(page))!.state;
    expect(s.selectedPart).toBeNull();
    expect(s.orbit).toEqual({ azimuth: 0, elevation: 0, zoom: 1 });
  });

  test("controls panel buttons are real toggles", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    const open = page.getByRole("button", { name: "3D controls" });
    await open.click();
    await expect(page.getByRole("button", { name: "Close 3D controls" })).toHaveAttribute("aria-expanded", "true");
    const exploded = page.getByRole("button", { name: "Exploded view" });
    await expect(exploded).toHaveAttribute("aria-pressed", "false");
    await exploded.click();
    await expect(exploded).toHaveAttribute("aria-pressed", "true");
    expect((await engine(page))!.state.exploded).toBe(true);
    await page.getByRole("button", { name: "Slow motion" }).click();
    expect((await engine(page))!.state.slowMotion).toBe(true);
    await page.getByRole("button", { name: "Glass globe" }).click();
    expect((await engine(page))!.state.selectedPart).toBe("globe");
    await expect(page.getByText(/^Glass globe: /)).toBeVisible();
    await page.getByRole("button", { name: "Reset view" }).click();
    expect((await engine(page))!.state.selectedPart).toBeNull();
  });

  test("pointer: drag rotates, click inspects a part", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    await page.waitForTimeout(1500);
    const vp = page.viewportSize()!;
    // Drag on empty space next to the object.
    await page.mouse.move(vp.width * 0.9, vp.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(vp.width * 0.9 - 200, vp.height * 0.5, { steps: 10 });
    await page.mouse.up();
    expect((await engine(page))!.state.orbit.azimuth).toBeLessThan(-30);
    // Reset, wait for the camera to settle, then click the middle of the object.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "3D controls" }).click();
    await page.getByRole("button", { name: "Auto-rotate" }).click();
    await page.getByRole("button", { name: "Close 3D controls" }).click();
    await page.waitForTimeout(2500);
    await page.mouse.click(vp.width * 0.71, vp.height * 0.72);
    await expect.poll(async () => (await engine(page))!.state.selectedPart).not.toBeNull();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("no auto-rotate, no continuous loop, content fully visible", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    const s = (await engine(page))!.state;
    expect(s.reducedMotion).toBe(true);
    expect(s.autoRotate).toBe(false);
    await page.getByRole("button", { name: "3D controls" }).click();
    await expect(page.getByRole("button", { name: "Auto-rotate" })).toBeDisabled();
    // The loop goes idle once the scene is drawn: no frames without input.
    await page.waitForTimeout(500);
    const f1 = (await engine(page))!.frames;
    await page.waitForTimeout(1500);
    expect((await engine(page))!.frames).toBe(f1);
    // Scrolling jumps straight to a cue (a handful of frames, not an animation).
    await page.locator("#construction").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    expect((await engine(page))!.frames - f1).toBeLessThan(15);
    // Section reveals are not animated: everything is at full opacity.
    const reveals = await page.locator("[data-reveal]").evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
    expect(reveals.every((o) => o === "1")).toBe(true);
  });
});

test.describe("responsive layout", () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`no horizontal overflow at ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: width < 768 ? 800 : 900 }, hasTouch: width < 768, isMobile: width < 768 });
      const page = await ctx.newPage();
      await page.goto("/");
      await waitForStatus(page, "ready");
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(0);
      for (const id of ["materials", "construction", "contact"]) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        expect(await overflow()).toBeLessThanOrEqual(0);
      }
      await page.getByRole("button", { name: "3D controls" }).click();
      expect(await overflow()).toBeLessThanOrEqual(0);
      const panel = await page.locator(".viewer-controls__panel").boundingBox();
      expect(panel!.x).toBeGreaterThanOrEqual(0);
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(width);
      if (width < 768) {
        await page.getByRole("button", { name: "Menu" }).click();
        await expect(page.getByRole("link", { name: "Contact" }).last()).toBeVisible();
        expect(await overflow()).toBeLessThanOrEqual(0);
      }
      await ctx.close();
    });
  }
});

test.describe("performance sanity", () => {
  test("frame loop stops while the tab is hidden and resumes when visible", async ({ page }) => {
    await page.addInitScript(COUNT_RAF);
    await page.goto("/");
    await waitForStatus(page, "ready");
    // Auto-rotate keeps the loop running while visible.
    const a = (await engine(page))!.frames;
    await page.waitForTimeout(1000);
    const b = (await engine(page))!.frames;
    expect(b - a).toBeGreaterThan(5);

    await setHidden(page, true);
    const snap = (await engine(page))!;
    expect(snap.pausedBy).toContain("hidden");
    const raf0 = await rafCalls(page);
    await page.waitForTimeout(1500);
    expect((await engine(page))!.frames).toBe(snap.frames);
    // No requestAnimationFrame calls at all from any loop while hidden.
    expect((await rafCalls(page)) - raf0).toBeLessThanOrEqual(1);

    await setHidden(page, false);
    await page.waitForTimeout(800);
    expect((await engine(page))!.frames).toBeGreaterThan(snap.frames);
  });

  test("frame loop stops while the canvas is off-screen", async ({ page }) => {
    await page.goto("/");
    await waitForStatus(page, "ready");
    // Simulate a project whose stage has scrolled out of view / been collapsed.
    await page.locator(".engine-stage").evaluate((el: HTMLElement) => (el.style.transform = "translateY(-300vh)"));
    await expect.poll(async () => (await engine(page))!.pausedBy).toContain("offscreen");
    const f = (await engine(page))!.frames;
    await page.waitForTimeout(1200);
    expect((await engine(page))!.frames).toBe(f);
    await page.locator(".engine-stage").evaluate((el: HTMLElement) => (el.style.transform = ""));
    await expect.poll(async () => (await engine(page))!.frames).toBeGreaterThan(f);
  });

  test("loop is idle when nothing moves (auto-rotate off, camera settled)", async ({ page }) => {
    await page.addInitScript(COUNT_RAF);
    await page.goto("/");
    await waitForStatus(page, "ready");
    await page.getByRole("button", { name: "3D controls" }).click();
    await page.getByRole("button", { name: "Auto-rotate" }).click();
    await page.waitForTimeout(3000);
    const f = (await engine(page))!.frames;
    const r = await rafCalls(page);
    await page.waitForTimeout(1500);
    expect((await engine(page))!.frames).toBe(f);
    expect((await rafCalls(page)) - r).toBeLessThanOrEqual(2);
  });
});

test.describe("forms", () => {
  test("validation, loading and success states", async ({ page }) => {
    await page.goto("/?webgl=off");
    const form = page.locator("#contact form");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Please enter your name.")).toBeVisible();
    await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
    await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Name", { exact: true }).fill("Test Person");
    await page.getByLabel("Email", { exact: true }).fill("not-an-email");
    await page.getByLabel("Email", { exact: true }).blur();
    await expect(page.getByText(/valid email address/)).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("person@example.com");
    await page.getByLabel("Message", { exact: true }).fill("Hello, this is a test message.");
    await page.getByLabel(/reply to me by email/).check();
    // Slow the server action down so the loading state is observable.
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1200));
      await route.continue();
    });
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
    await expect(form.getByText(/Demo only: your message passed server-side validation/)).toBeVisible();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("");
  });
});

test.describe("SEO", () => {
  test("metadata, robots and sitemap", async ({ page, request }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Starter kit demo/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /3D starter kit/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https?:\/\/[^/]+\/?$/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.png/);
    // Not indexable unless NEXT_PUBLIC_SITE_INDEXABLE=true.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("<loc>");
    expect(await page.locator("h1").count()).toBe(1);
  });
});
