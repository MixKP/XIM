---
name: xim
description: >-
  Front-door engineering router for xim. Use before designing, implementing,
  refactoring, or committing software so code follows Clean Code, Naming
  Conventions, Anti-Slop Design Pattern standards, idiomatic Language/Framework
  best practices, and the zero-token Git branching workflow.
---

# xim Engineering Router

Follow this minimal-token workflow before bootstrapping, designing, implementing, refactoring, or committing production code.

## 0. Bootstrap New Projects via Official CLIs (Zero Scaffold Slop)

When creating a brand-new project, monorepo, monorepo member, or multi-repo workspace, **never hand-write framework boilerplate** (`package.json`, `vite.config.ts`, `tsconfig.json`, `angular.json`, `pom.xml`, `Cargo.toml`) from memory. Call **`xim_scaffold_project`** once (using `vite` as the frontend hub, `nextjs`, `angular`, `nestjs`, `hono`, `pnpm-monorepo`, `turborepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, or `rust-cargo`) to delegate to official non-interactive CLIs and initialize Day-0 `main -> dev` Git topology cleanly.

## 1. Resolve Stack, Architecture & Patterns in One Call

Call `xim_recommend_pattern` with `taskOrSmell`, `cwd` (the target project root or subdirectory), and optionally `includeExcerpts: true` to inline targeted playbook excerpts in a single round-trip:

- Auto-detects the repository's languages and frameworks across single repos, monorepo workspaces, and subdirectories (`typescript`, `java`, `python`, `go`, `rust`, `vue`, `angular`, `react-nextjs`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `go-http-frameworks`) and filters out irrelevant foreign idioms.
- Matches both **Macro** Architectural Styles (`architectural-styles`) and **Micro** GoF Design Patterns / Principles / Language & Framework idioms—always obey every returned **YAGNI Stop-Rule**.
- Returns the exact minimal `slugs` list (or inline excerpts when `includeExcerpts: true`).

## 2. Fetch Targeted Playbooks or Sections (When Needed)

If `includeExcerpts` was not used, call `xim_get_knowledge` once with `slugs: [...]` and optional `sections: [...]` (or read `xim://playbooks/{slug}` MCP resources). Only call `xim_list_knowledge` when browsing for extra custom guides.

## 3. Execute via TDD (Red -> Green -> Refactor) & Zero Technical Debt

1. **Think Before Writing:** Verify target layer (`domain`/`adapters`/`cli`/`mcp`), exact relative import paths, explicit boundary types, and upfront preconditions _before_ writing files to disk.
2. **Test-First (TDD):** Write a failing behavioral test first (**RED**), watch it fail for the expected reason, write the minimal clean code to pass (**GREEN**), then clean up duplication and structure while green (**REFACTOR**). On `fix/*` branches, always reproduce the bug in a failing test first.
3. **Zero Anti-Slop & Zero Broken Windows:** Confirm zero banned junk drawers (`utils.ts`, `helpers.ts`), zero pass-through wrappers, zero `I`-prefixed interfaces, zero `any` / unsafe casts, zero narrative comments (self-documenting code only), and zero `eslint-disable` / `@ts-ignore` debt shortcuts.
4. **Enforce Boundaries & Quality Gates:** Confirm I/O and framework details stay behind adapter boundaries, run **`xim_verify_changes`** to mechanically catch junk-drawer files, secret files, conflict markers, and lint/type suppressions, then run the project's quality gates (`typecheck`, `lint --max-warnings 0`, `format`, and `test`).

## 4. Zero-Token Git, Rebase-Merge & Parallel Sub-Agent Discipline

1. Always branch `feat/<feature-name>` (or `fix/...`, `refactor/...`) from `dev`—never commit directly to `main` or `dev`.
2. When running multiple sub-agents in parallel, isolate each sub-agent in its own working tree off `dev` via **`xim_prepare_worktree`** (or `Workspace: "share"`) so concurrent writers never collide.
3. Commit in **one single call** via `xim_create_commit` (pass `shouldVerifyChanges: true` to gate commits against anti-slop errors automatically).
4. As soon as quality gates pass, immediately call **`xim_merge_branch`** to rebase onto `dev` and fast-forward merge into `dev` (or merge PR targeting `dev` with **Rebase and merge** on GitHub remotes), keeping `dev` linear and up to date.
5. **Never merge into `main`**—stop at `dev` so the human developer can review `dev` and perform the final `dev -> main` PR Rebase & Merge.
