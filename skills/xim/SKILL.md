---
name: xim
description: >-
  Front-door engineering router for xim. Use before designing, implementing,
  refactoring, or committing software so code follows Clean Code, Naming
  Conventions, Anti-Slop Design Pattern standards, idiomatic Language/Framework
  best practices, and the zero-token Git branching workflow.
---

# xim Engineering Router

Follow this minimal-token workflow before writing, refactoring, or committing production code.

## 1. Resolve Stack, Architecture & Patterns in One Call

Call `xim_recommend_pattern` with `taskOrSmell` AND `cwd` (the target project root):

- Auto-detects the repository's languages and frameworks (`typescript`, `java`, `python`, `go`, `rust`, `vue`, `angular`, `react-nextjs`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `go-http-frameworks`) and filters out irrelevant foreign idioms.
- Matches both **Macro** Architectural Styles (`architectural-styles`) and **Micro** GoF Design Patterns / Principles / Language & Framework idioms—always obey every returned **YAGNI Stop-Rule**.
- Returns the exact minimal `slugs` list to fetch next.

## 2. Fetch Only the Recommended Playbooks in One Batch

Call `xim_get_knowledge` once with `slugs: [...]` from Step 1 (frontmatter is stripped automatically to minimize tokens). Only call `xim_list_knowledge` when browsing for extra custom guides.

## 3. Execute & Verify Against Anti-Slop Guardrails

Before committing:

1. Confirm zero banned junk drawers (`utils.ts`, `helpers.ts`), zero pass-through wrappers, zero `I`-prefixed interfaces, zero unsafe casts, and zero narrative comments (code must be self-documenting).
2. Confirm I/O and framework details stay behind adapter boundaries, not inside domain logic.
3. Run the project's quality gates (`typecheck`, `lint`, `format`, and `test`) and verify they pass cleanly.

## 4. Zero-Token Git & PR Discipline

1. Always branch `feat/<feature-name>` (or `fix/...`, `refactor/...`) from `dev`—never commit directly to `main` or `dev`.
2. Commit in **one single call** via `xim_create_commit` (do not run multi-step `git status`/`git add`/`cz`/`git log` shell loops).
3. Promote work in two PR stages: open PR `feat/<feature-name>` -> `dev`, verify `dev`, then open PR `dev` -> `main`.
