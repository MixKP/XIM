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

When creating a brand-new project, full-stack workspace, monorepo, monorepo member, or multi-repo workspace, **never hand-write framework boilerplate** (`package.json`, `vite.config.ts`, `tsconfig.json`, `angular.json`, `pom.xml`, `Cargo.toml`) from memory. Call **`xim_scaffold_project`** once (single preset: `vite`, `nextjs`, `angular`, `nestjs`, `hono`, `pnpm-monorepo`, `turborepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`; or full-stack `members` combining frontend + backend) to delegate to official non-interactive CLIs and initialize Day-0 `main -> dev` Git topology cleanly.

## 1. Validate Requirements, NFRs & Visual System Design (`requirements-and-sdlc` & `xim arch`)

Before writing code, confirm you are building an engineered **Software Product** rather than a throwaway script:

1. **Requirements & NFR Gate (`requirements-and-sdlc`):** Run a quick TELOS check, eliminate ambiguity (never silently invent business rules), verify applicable **Non-Functional Requirements** (Security, Reliability/Idempotency, Performance/Payload Bounds, Observability, Portability), and define objective **`Given-When-Then` Acceptance Criteria** paired via V-Model to automated tests.
2. **Visual System Design & Behavioral Modeling (`xim arch` & `software-design-and-modeling`):** For new systems, multi-service setups, or major architectural changes, call **`xim_design_architecture`** with structured layers (`frontend`, `gateway`, `api`, `domain`, `queue`, `cache`, `database`, `adapter`, `infra`) and explicit `tech` SVG logo slugs (`docker`, `kubernetes`, `go`, `rust`, `python`, `java`, `typescript`, `nodejs`, `react`, `nextjs`, `vue`, `angular`, `nestjs`, `spring-boot`, `fastapi`, `hono`, `postgresql`, `mysql`, `mongodb`, `redis`, `kafka`, `rabbitmq`, `nginx`, `graphql`, `grpc`, `s3`, `auth`) to generate `docs/architecture.drawio`. Pair with a Mermaid `sequenceDiagram` or `stateDiagram-v2` whenever async workflows or stateful lifecycles carry risk.
3. **Human Approval Gate:** Present the diagram and wait for the human to review or edit it live via **`xim arch`** (or `shouldOpenStudio: true`), then call **`xim_read_architecture`** to read back the human-approved layers, components, connections, and Clean Architecture / DFD / ADP cycle / Fan-Out boundary warnings before coding.

## 2. Resolve Stack, Architecture & Patterns in One Call

Call `xim_recommend_pattern` with `taskOrSmell`, `cwd` (the target project root or subdirectory), and optionally `includeExcerpts: true` to inline targeted playbook excerpts in a single round-trip:

- Auto-detects the repository's languages and frameworks across single repos, monorepo workspaces, and subdirectories (`typescript`, `javascript`, `html`, `css-styling`, `ui-components-and-howto-recipes`, `java`, `kotlin`, `csharp-dotnet`, `python`, `go`, `rust`, `c-cpp`, `php`, `bash-shell`, `vue`, `angular`, `react-nextjs`, `bootstrap`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `django`, `go-http-frameworks`) and filters out irrelevant foreign idioms.
- Matches both **Macro** Architectural Styles (`architectural-styles`) and **Micro** GoF Design Patterns / Principles / Language & Framework idioms—always obey every returned **YAGNI Stop-Rule**.
- Returns the exact minimal `slugs` list (or inline excerpts when `includeExcerpts: true`).

## 3. Fetch Targeted Playbooks or Sections (When Needed)

If `includeExcerpts` was not used, call `xim_get_knowledge` once with `slugs: [...]` and optional `sections: [...]` (or read `xim://playbooks/{slug}` MCP resources). Only call `xim_list_knowledge` when browsing for extra custom guides.

## 4. Execute via TDD (Red -> Green -> Refactor) & Zero Technical Debt

1. **Think Before Writing:** Verify target layer (`domain`/`adapters`/`cli`/`mcp`), exact relative import paths, explicit boundary types, and upfront preconditions _before_ writing files to disk.
2. **Test-First (TDD) & Systematic Coverage (`tdd-and-testing`, `software-testing-techniques`):** Write failing behavioral tests first (**RED**) covering Equivalence Partitions, Robust BVA (`min-1, min, max, max+1`), Decision Tables / State Transitions, and negative error-path branches (never stop at a single happy-path case), watch them fail for the expected reason, write minimal clean code (**GREEN**), then refactor while green (**REFACTOR**). On `fix/*` branches, always reproduce the bug in a failing regression test first.
3. **Zero Anti-Slop & Zero Broken Windows:** Confirm zero banned junk drawers (`utils.ts`, `helpers.ts`), zero pass-through wrappers, zero `I`-prefixed interfaces, zero `any` / unsafe casts, zero narrative comments (self-documenting code only), and zero `eslint-disable` / `@ts-ignore` debt shortcuts.
4. **Enforce Boundaries, Security & Quality Gates:** Confirm I/O and framework details stay behind adapter boundaries, run **`xim_verify_changes`** (`xim check`) to mechanically catch junk-drawer files, secret files, hardcoded credentials, dangerous dynamic/shell execution, conflict markers, lint/type suppressions, and Phase 3 complexity ceilings (`file <= 650 lines`, `params <= 5`, `nesting <= 4`), then run the project's quality gates (`typecheck`, `lint --max-warnings 0`, `format`, and `test`).

## 5. SCM Baselines, 4-Type Maintenance Branching & Parallel Sub-Agent Discipline

1. Classify every change by IEEE Maintenance Type and branch from `dev` (`feat|perf/*` = Perfective, `fix/*` = Corrective, `build|ci|chore/*` = Adaptive, `refactor|test|docs/*` = Preventive; never mix Preventive refactors with Corrective/Perfective behavior changes, and never commit directly to `main` or `dev`). On undocumented legacy repos, reverse-engineer first via `xim arch import` / `xim_read_architecture({ shouldAutoImportIfMissing: true })` (`software-maintenance-and-scm`).
2. When running multiple sub-agents in parallel, isolate each sub-agent in its own working tree off `dev` via **`xim_prepare_worktree`** (or `Workspace: "share"`) so concurrent writers never collide.
3. Commit in **one single call** via `xim_create_commit` (pass `shouldVerifyChanges: true` to gate commits against anti-slop/OWASP errors, and flag breaking changes via `isBreaking: true` / `BREAKING CHANGE:` for SemVer `MAJOR` Change Control).
4. As soon as quality gates pass, immediately call **`xim_merge_branch`** to rebase onto `dev` and fast-forward merge into `dev` (or merge PR targeting `dev` with **Rebase and merge** on GitHub remotes), keeping `dev` linear and up to date.
5. **Never merge into `main`**—stop at `dev` so the human developer reviews the `dev` integration baseline and performs the final `dev -> main` release promotion.
