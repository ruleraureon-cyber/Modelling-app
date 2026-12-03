# Modelling app

A reusable **3D website design and engineering system**. Give it a business brief, and Claude Code researches, designs, builds, tests and hands over a production-ready website (Next.js, with Three.js / React Three Fiber 3D only where it actually helps the business). Everything built with it is saved in this repository.

## How to use it

1. Open Claude Code (claude.ai/code) with this repository selected.
2. Describe the business, or fill in a copy of [templates/project-brief.md](templates/project-brief.md).
3. Run the command:
   ```
   /build-3d-website projects/my-shop/brief.md
   ```
   or just describe it:
   ```
   /build-3d-website A luxury jewellery shop in Dhaka that wants online enquiries
   ```
4. **Gate 1:** Claude presents the strategy, sitemap, colours, fonts, homepage layout, 3D concept and mobile plan. You approve or ask for changes.
5. Claude builds and tests everything, then shows the result at **Gate 2**. Nothing is published until you approve.

Every website starts from the tested starter kit, not a blank folder. To create a project by hand:

```
npm run new-project -- my-shop --name "My Shop"
cd projects/my-shop/site && npm install && npm run dev
```

See the live demo of the kit with `cd starter && npm install && npm run dev`.

## What's inside

| Path | What it is |
| --- | --- |
| [prompts/universal-3d-website-master-prompt.md](prompts/universal-3d-website-master-prompt.md) | The master prompt: roles, 12 phases, rules, approval gates, quality standard |
| [.claude/commands/build-3d-website.md](.claude/commands/build-3d-website.md) | The `/build-3d-website` command that runs it |
| [starter/](starter/) | The starter kit every website begins from: Next.js + 3D engine + site foundations + demo ([how it works](starter/README.md)) |
| [scripts/new-project.mjs](scripts/new-project.mjs) | `npm run new-project -- <slug>`: copies the starter into `projects/<slug>/site/` with a brief and decisions log |
| [templates/project-brief.md](templates/project-brief.md) | Brief form to fill in for each new website |
| [checklists/](checklists/) | Gate 1 design approval, QA checklist, Gate 2 publication approval |
| [projects/](projects/) | One folder per website built: brief, design, decisions, `site/` code, reports |
| [docs/](docs/) | Notes about this system and its decisions log |

## Rules it always follows

- Never invents business facts, prices, reviews, addresses or contact details. Unknowns are listed for you to confirm.
- Every website stays in its own `projects/<name>/` folder and branch.
- Nothing is published without your explicit approval.
