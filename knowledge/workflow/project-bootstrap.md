---
title: Day-0 Project Bootstrap, Official CLI Scaffolding & Topology Selection
category: workflow
tags:
  [bootstrap, setup, scaffold, init, vite, monorepo, multi-repo, single-repo, day-0, token-saving]
summary: Delegate new project creation to official non-interactive ecosystem CLIs via xim_scaffold_project instead of hand-writing boilerplate slop, and initialize main -> dev Git topology cleanly across single-repo, monorepo, and multi-repo layouts.
isCore: false
patterns:
  - patternName: Official Non-Interactive CLI Scaffolding
    classification: Workflow Pattern
    problemSignals:
      [
        new project,
        bootstrap project,
        setup project,
        scaffold app,
        init frontend,
        create vite,
        create nextjs,
        init boilerplate,
      ]
    whenToUse: Starting any new app, service, or workspace so official ecosystem CLIs (vite, nextjs, angular, nestjs, hono, spring-boot, python-uv, go-mod, rust-cargo) generate up-to-date scaffolds in one call without burning LLM tokens.
    stopRule: Never hand-write 15+ framework starter files (package.json, vite.config, tsconfig, angular.json, pom.xml, Cargo.toml) from LLM memory when an official non-interactive scaffolder exists.
  - patternName: Repository Topology Selection (Single-Repo vs Monorepo vs Multi-Repo)
    classification: Workflow Pattern
    problemSignals:
      [
        monorepo,
        multi-repo,
        single-repo,
        workspace layout,
        apps and packages,
        pnpm workspace,
        turborepo,
        polyrepo,
      ]
    whenToUse: Deciding before Day-0 Git init whether deployables belong in one single-repo, a shared-contract monorepo, or independent multi-repo repositories.
    stopRule: Default to single-repo for one cohesive app or CLI; do not add monorepo tooling (Turborepo/Nx) until at least two deployables genuinely share packages or atomic releases.
  - patternName: Day-0 Git & Mechanical Quality Gate Bootstrap
    classification: Workflow Pattern
    problemSignals:
      [
        day-0 setup,
        git init main dev,
        initial commit,
        pre-commit hook,
        eslint prettier setup,
        xim init,
      ]
    whenToUse: Immediately after scaffolding a new repository so main holds the clean Day-0 scaffold commit, dev is checked out for feature work, and strict linting/formatting/typechecking runs before any feature code is written.
    stopRule: Never initialize nested .git directories inside monorepo apps/* or packages/* members; only the monorepo root (or each sibling repo in multi-repo) owns a .git directory.
---

# Day-0 Project Bootstrap, Official CLI Scaffolding & Topology Selection

Hand-writing framework boilerplate from LLM memory wastes 10,000+ tokens and hallucinates outdated dependency versions and broken configs. Always delegate Day-0 scaffolding to official ecosystem CLIs through **`xim_scaffold_project`** (or CLI `xim scaffold`).

## 1. Zero-Token Official CLI Delegation (`xim_scaffold_project`)

Instead of generating starter files manually or hanging on interactive terminal prompts, invoke `xim_scaffold_project` once with the right preset:

| Ecosystem Role                                                     | Preset          | Official Underlying CLI / Blueprint                                                                       |
| ------------------------------------------------------------------ | --------------- | --------------------------------------------------------------------------------------------------------- |
| **Frontend Hub (Vue, React, Svelte, Solid, Preact, Lit, Vanilla)** | `vite`          | `create-vite --template <vue-ts\|react-ts\|svelte-ts\|...> --no-interactive`                              |
| **Fullstack React**                                                | `nextjs`        | `create-next-app@latest --yes --typescript --eslint --tailwind --app --src-dir --disable-git`             |
| **Enterprise Frontend**                                            | `angular`       | `@angular/cli@latest new --defaults --skip-git --strict`                                                  |
| **Enterprise Node Backend**                                        | `nestjs`        | `@nestjs/cli@latest new --skip-git --strict`                                                              |
| **Lightweight Edge / Node API**                                    | `hono`          | `create-hono@latest --template <nodejs\|bun\|cloudflare-workers>`                                         |
| **Clean Node/TS Library or CLI**                                   | `ts-clean`      | Instant offline Hexagonal TypeScript starter (`src/domain`, `src/adapters`, strict `tsconfig.json`)       |
| **Lightweight Monorepo Root**                                      | `pnpm-monorepo` | Instant offline `pnpm-workspace.yaml` (`apps/*`, `packages/*`), root `package.json`, `tsconfig.base.json` |
| **Cached Task Monorepo Root**                                      | `turborepo`     | `create-turbo@latest --package-manager <pm> --skip-install`                                               |
| **Java Backend**                                                   | `spring-boot`   | Official Spring Initializr (`start.spring.io/starter.tgz`, Java 21, Maven)                                |
| **Python / FastAPI**                                               | `python-uv`     | `uv init --app --no-workspace --vcs none`                                                                 |
| **Go Service**                                                     | `go-mod`        | `go mod init <module>` + `cmd/<name>/main.go`                                                             |
| **Rust Service / CLI**                                             | `rust-cargo`    | `cargo init --bin --vcs none`                                                                             |

Pass `isDryRun: true` (`--dry-run`) first whenever you want to inspect the exact non-interactive commands before touching disk.

## 2. Choosing Repository Topology (`single-repo` vs `monorepo` vs `multi-repo`)

- **`single-repo` (Default)**:
  - Use for a single product, API, CLI, or library.
  - One `.git` root (`main` -> Day-0 commit -> `dev`).
- **`monorepo` (`pnpm-monorepo` or `turborepo` + `members`)**:
  - Use when 2+ apps/services (`apps/web`, `apps/api`) share typed contracts/packages (`packages/contracts`) and evolve together under one team.
  - `xim_scaffold_project` strips any nested `.git` inside `apps/*` and `packages/*` and initializes **one** root `.git` (`main -> dev`).
  - To add another app later into an existing monorepo, call `xim_scaffold_project` with `topology: "monorepo-member"` (guarantees zero nested `.git`).
- **`multi-repo` (`members` without root `.git`)**:
  - Use when services have independent release cycles, strict access isolation, or polyglot teams deploying separately.
  - Creates a clean parent workspace folder with **no** root `.git`, and initializes independent `main -> dev` Git repositories inside each member repo.

## 3. Day-0 Post-Scaffold Checklist

1. Confirm `main` holds the clean Day-0 scaffold commit and active branch is `dev`.
2. Enable strict mechanical guardrails (`typecheck`, linter, formatter, pre-commit hook) appropriate for the stack.
3. Wire `xim init --scope project` (or use global `xim`) so AI agents enforce architecture, language idioms, and `feat/* -> rebase-merge dev` from the very first feature.
