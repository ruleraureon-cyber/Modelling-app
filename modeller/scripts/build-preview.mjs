// Builds a single self-contained HTML file of the app (all JS and CSS inline)
// for sharing a private preview link. Export is disabled in this build.
//   node scripts/build-preview.mjs  ->  preview/modeller-preview.html
import { build } from "vite";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

process.env.VITE_PREVIEW = "1";
const outDir = "preview-dist";
await build({
  logLevel: "warn",
  build: { outDir, emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
});
const assets = join(outDir, "assets");
const files = readdirSync(assets);
const js = files.filter((f) => f.endsWith(".js"));
const css = files.filter((f) => f.endsWith(".css"));
if (js.length !== 1) throw new Error(`Expected one JS bundle, got ${js.join(", ")}`);
const esc = (s) => s.replace(/<\/script/gi, "<\\/script");
const html = `<title>Modeller preview</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>${css.map((f) => readFileSync(join(assets, f), "utf8")).join("\n")}
:root{color-scheme:dark}html,body{height:100%;background:#0e1013}</style>
<div id="root"></div>
<script type="module">${esc(readFileSync(join(assets, js[0]), "utf8"))}</script>
`;
mkdirSync("preview", { recursive: true });
writeFileSync("preview/modeller-preview.html", html);
console.log(`preview/modeller-preview.html ${(html.length / 1024).toFixed(0)} KB`);
