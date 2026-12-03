// Renders the WebGL fallback poster and the Open Graph image from the running
// site, so the static fallback always matches the real 3D model.
//
//   npm run build && npm start   (in another terminal)
//   npm run demo:poster -- http://localhost:3000
//
// Writes public/demo/poster.png (transparent, cropped to the object) and
// public/og.png (1200x630 screenshot of the hero).
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });

async function ready(page) {
  await page.waitForFunction(() => window.__engine?.state.status === "ready", null, { timeout: 60_000 });
  await page.waitForTimeout(2500); // let the camera settle
}

// 1. Poster: only the canvas, transparent background, cropped to the object.
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await page.goto(`${base}/?quality=high`, { waitUntil: "networkidle" });
  await ready(page);
  await page.addStyleTag({ content: "header, main, footer, .viewer-controls, .engine-labels, .engine-poster { visibility: hidden !important } html, body, .engine-stage { background: transparent !important }" });
  await page.waitForTimeout(300);
  const shot = await page.screenshot({ omitBackground: true });
  const cropped = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (data[(y * c.width + x) * 4 + 3] > 8) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
    const pad = 24;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(c.width - 1, maxX + pad); maxY = Math.min(c.height - 1, maxY + pad);
    const out = document.createElement("canvas");
    out.width = maxX - minX + 1;
    out.height = maxY - minY + 1;
    out.getContext("2d").drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    return { url: out.toDataURL("image/png"), width: out.width, height: out.height };
  }, shot.toString("base64"));
  writeFileSync("public/demo/poster.png", Buffer.from(cropped.url.split(",")[1], "base64"));
  console.log(`public/demo/poster.png ${cropped.width}x${cropped.height}`);
  await page.close();
}

// 2. Open Graph image: the hero as people will see it.
{
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await page.goto(`${base}/?quality=high`, { waitUntil: "networkidle" });
  await ready(page);
  await page.addStyleTag({ content: ".viewer-controls { display: none !important }" });
  await page.screenshot({ path: "public/og.png" });
  console.log("public/og.png 1200x630");
  await page.close();
}
await browser.close();
