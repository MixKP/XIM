---
name: xim
description: >-
  Front-door engineering router for xim. Use before designing, implementing,
  refactoring, or committing software so code follows Clean Code, Naming
  Conventions, Anti-Slop Design Pattern standards, and the zero-token Git
  branching workflow.
---

# xim Engineering Router

Follow this workflow before writing, refactoring, or committing production code to eliminate AI slop and minimize token waste.

## 1. Match the Problem to an Architecture or Pattern First

Call `xim_recommend_pattern` with a short description of the task, project structure challenge, axis of variation, or code smell:

- **Macro (folder & module structure):** matches canonical Architectural Styles in `architectural-styles` (_Layered, Hexagonal, Clean/Onion, Modular Monolith, Vertical Slice, Microservices_).
- **Micro (class & function design):** matches canonical 22 GoF Design Patterns (`creational-patterns`, `structural-patterns`, `behavioral-patterns`) and Tactical Enterprise patterns (`clean-code-architecture`).
- Always review the returned **YAGNI Stop-Rule**—do not introduce a layer or pattern if the Stop-Rule applies.

## 2. Load Only the Relevant Playbooks

Call `xim_list_knowledge` to check available guides, then fetch only what applies in one batch via `xim_get_knowledge` (`slugs: [...]`):

- Core defaults: `anti-slop-guardrails`, `engineering-principles`, `naming-conventions`, `clean-code-architecture`, `design-pattern-selector`, `git-workflow`.
- **Target Language Idioms (required when coding):** Load the matching language guide (`typescript-best-practices`, `java-best-practices`, `python-best-practices`, `go-best-practices`, `rust-best-practices` — discoverable via `xim_list_knowledge({ category: "language" })`) so generated code uses human-native idioms of that language rather than generic cross-language AI patterns.
- **Target Framework Idioms (required when using a framework):** Load the matching framework guide (`vue-best-practices`, `angular-best-practices`, `react-nextjs-best-practices`, `nestjs-best-practices`, `express-hono-best-practices`, `spring-boot-best-practices`, `fastapi-best-practices`, `go-http-frameworks-best-practices` — discoverable via `xim_list_knowledge({ category: "framework" })`) so code uses current, idiomatic framework patterns instead of obsolete legacy boilerplate.
- Check the Principle Trade-off Hierarchy (`KISS`/`YAGNI`/`AHA` vs `SOLID`/`DRY`) before introducing abstractions.
- Pull additional domain-specific playbooks only when the task requires them.

## 3. Execute & Verify Against Anti-Slop Guardrails

Before committing:

1. Confirm zero banned junk drawers (`utils.ts`, `helpers.ts`), zero pass-through wrappers, zero `I`-prefixed interfaces, and zero narrative comments (code must be self-documenting).
2. Confirm I/O and framework details stay behind adapter boundaries, not inside domain logic.
3. Run the project's quality gates (`typecheck`, `lint`, `format`, and `test`) and verify they pass cleanly.

## 4. Zero-Token Git & PR Discipline

1. Always branch `feat/<feature-name>` (or `fix/...`, `refactor/...`) from `dev`—never commit directly to `main` or `dev`.
2. Commit in **one single call** via `xim_create_commit` (do not run multi-step `git status`/`git add`/`cz`/`git log` shell loops).
3. Promote work in two PR stages: open PR `feat/<feature-name>` -> `dev`, verify `dev`, then open PR `dev` -> `main`.
