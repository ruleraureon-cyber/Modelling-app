#!/usr/bin/env node
// Start a new website from the starter kit.
//
//   npm run new-project -- <project-slug> [--name "Business Name"]
//
// Creates:
//   projects/<slug>/site/        a copy of starter/ (without node_modules/build output)
//   projects/<slug>/brief.md     from templates/project-brief.md
//   projects/<slug>/decisions.md decisions log, first entry records the starter version
//
// It never overwrites an existing project.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Paths inside starter/ that are never copied (generated or machine-specific). */
export const EXCLUDE = ["node_modules", ".next", "out", "test-results", "playwright-report", "public/draco", "next-env.d.ts", ".env", ".env.local"];

export function isValidSlug(slug) {
  return typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 60;
}

function parseArgs(argv) {
  const args = { slug: null, name: null, projectsDir: join(repoRoot, "projects") };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--name") args.name = argv[++i];
    else if (a === "--projects-dir") args.projectsDir = resolve(argv[++i]);
    else if (!a.startsWith("--") && !args.slug) args.slug = a;
  }
  return args;
}

function starterVersion() {
  try {
    return execSync("git log -1 --format=%h -- starter", { cwd: repoRoot, encoding: "utf8" }).trim() || "uncommitted";
  } catch {
    return "unknown";
  }
}

export function createProject({ slug, name, projectsDir, today = new Date().toISOString().slice(0, 10) }) {
  if (!isValidSlug(slug)) throw new Error(`Invalid project slug "${slug}". Use lowercase letters, numbers and hyphens, e.g. "harbour-hotel".`);
  const projectDir = join(projectsDir, slug);
  if (existsSync(projectDir)) throw new Error(`projects/${slug} already exists; nothing was changed.`);

  const starterDir = join(repoRoot, "starter");
  const siteDir = join(projectDir, "site");
  mkdirSync(projectDir, { recursive: true });
  cpSync(starterDir, siteDir, {
    recursive: true,
    filter: (src) => {
      const rel = relative(starterDir, src).split(sep).join("/");
      if (rel === "") return true;
      return !EXCLUDE.some((ex) => rel === ex || rel.startsWith(ex + "/")) && !rel.endsWith(".tsbuildinfo");
    },
  });

  // Name the app after the project.
  const pkgPath = join(siteDir, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  pkg.name = slug;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

  // Brief from the template; only the name is pre-filled (if given). Nothing invented.
  let brief = readFileSync(join(repoRoot, "templates/project-brief.md"), "utf8");
  brief = brief.replace("Copy this file to `projects/<project-slug>/brief.md` and fill it in.", `Brief for \`${slug}\`. Fill it in.`);
  if (name) brief = brief.replace("| Business name | |", `| Business name | ${name.replace(/\|/g, "\\|")} |`);
  writeFileSync(join(projectDir, "brief.md"), brief);

  const version = starterVersion();
  writeFileSync(
    join(projectDir, "decisions.md"),
    `# Decisions: ${name ?? slug}\n\nRecord every important decision here (date, decision, reason).\n\n| Date | Decision | Reason |\n| --- | --- | --- |\n| ${today} | Created from the starter kit (\`starter/\` at ${version}) with \`npm run new-project\`. | Start from tested foundations. |\n`,
  );
  return { projectDir, siteDir };
}

const isMain = process.argv[1] && basename(process.argv[1]) === "new-project.mjs";
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error('Usage: npm run new-project -- <project-slug> [--name "Business Name"]');
    process.exit(1);
  }
  try {
    const { projectDir, siteDir } = createProject(args);
    const rel = (p) => relative(repoRoot, p) || ".";
    console.log(`Created ${rel(projectDir)}/
  brief.md       fill this in (or let /build-3d-website do it)
  decisions.md   decisions log
  site/          Next.js app copied from starter/

Next:
  cd ${rel(siteDir)} && npm install && npm run dev`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
