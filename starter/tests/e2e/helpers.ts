import { expect, type Page } from "@playwright/test";

export interface EngineSnapshot {
  frames: number;
  running: boolean;
  pausedBy: string[];
  state: {
    status: string;
    tier: string;
    webgl: string;
    exploded: boolean;
    blueprint: boolean;
    selectedPart: string | null;
    autoRotate: boolean;
    reducedMotion: boolean;
    slowMotion: boolean;
    orbit: { azimuth: number; elevation: number; zoom: number };
    cuePosition: number;
  };
}

export const engine = (page: Page) =>
  page.evaluate(() => {
    const e = (window as unknown as { __engine?: EngineSnapshot }).__engine;
    return e ? { frames: e.frames, running: e.running, pausedBy: [...e.pausedBy], state: JSON.parse(JSON.stringify(e.state)) } : null;
  }) as Promise<EngineSnapshot | null>;

export async function waitForStatus(page: Page, status: string) {
  await expect.poll(async () => (await engine(page))?.state.status, { timeout: 45_000 }).toBe(status);
}

/** Collect console errors, page errors and failed requests. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
  });
  return errors;
}

/** Make the page believe WebGL does not exist (as on old devices / blocked GPUs). */
export const DISABLE_WEBGL = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    if (/webgl/i.test(type)) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (orig as any).call(this, type, ...rest);
  } as typeof orig;
};

/** Count requestAnimationFrame calls (any loop in the page, ours or a stray one). */
export const COUNT_RAF = () => {
  const w = window as unknown as { __rafCalls: number };
  w.__rafCalls = 0;
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    w.__rafCalls++;
    return orig(cb);
  };
};

export const rafCalls = (page: Page) => page.evaluate(() => (window as unknown as { __rafCalls: number }).__rafCalls);

export async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}
