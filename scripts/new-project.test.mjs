// npm run test:scripts
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createProject, isValidSlug } from "./new-project.mjs";

test("validates slugs", () => {
  assert.ok(isValidSlug("harbour-hotel"));
  assert.ok(!isValidSlug("Harbour Hotel"));
  assert.ok(!isValidSlug("../escape"));
  assert.ok(!isValidSlug("-x"));
});

test("copies the starter and creates brief and decisions", () => {
  const dir = mkdtempSync(join(tmpdir(), "np-"));
  try {
    const { projectDir, siteDir } = createProject({ slug: "test-shop", name: "Test | Shop", projectsDir: dir, today: "2026-01-01" });
    assert.ok(existsSync(join(siteDir, "src/engine/index.ts")));
    assert.ok(existsSync(join(siteDir, "package.json")));
    assert.ok(!existsSync(join(siteDir, "node_modules")), "node_modules is not copied");
    assert.ok(!existsSync(join(siteDir, ".next")), "build output is not copied");
    assert.equal(JSON.parse(readFileSync(join(siteDir, "package.json"), "utf8")).name, "test-shop");
    const brief = readFileSync(join(projectDir, "brief.md"), "utf8");
    assert.match(brief, /\| Business name \| Test \\\| Shop \|/);
    assert.match(brief, /Missing information to confirm/);
    assert.match(readFileSync(join(projectDir, "decisions.md"), "utf8"), /2026-01-01 \| Created from the starter kit/);
    assert.throws(() => createProject({ slug: "test-shop", projectsDir: dir }), /already exists/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
