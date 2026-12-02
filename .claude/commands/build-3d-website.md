---
description: Build a website with the Universal 3D Website Design & Engineering System (strategy -> design approval -> build -> QA -> handover)
argument-hint: <path to a filled brief, e.g. projects/my-shop/brief.md, or a short description>
---

You are running the owner's Universal 3D Website Design & Engineering System from this repository.

1. Read `prompts/universal-3d-website-master-prompt.md` in full. It is your operating brief; follow every phase, rule and approval gate in it.
2. Project inputs: $ARGUMENTS
   - If that is a path to a brief file, read it.
   - If it is a description, or empty, copy `templates/project-brief.md` to `projects/<project-slug>/brief.md`, fill in what the owner gave you, and list every missing item as "to confirm". Never invent business facts.
3. Everything for this website lives in `projects/<project-slug>/` inside this repository: brief, research notes, design direction, the Next.js app itself (`projects/<project-slug>/site/`), test reports and handover docs. Don't create files for it anywhere else.
4. Work on a branch named `site/<project-slug>`, commit and push as you go, and open a pull request when the build is complete.
5. Use `checklists/gate-1-design-approval.md` to prepare Gate 1 and STOP for the owner's approval before substantial implementation. Use `checklists/qa-checklist.md` before Gate 2 and `checklists/gate-2-publication-approval.md` to present the result. Never publish without explicit approval.
6. Record decisions in `projects/<project-slug>/decisions.md`.
