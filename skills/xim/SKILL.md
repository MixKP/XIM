---
name: xim
description: >-
  Front-door engineering router for xim. Use before designing, implementing, or
  refactoring software so code follows Clean Code, Naming Conventions, and
  Anti-Slop Design Pattern standards.
---

# xim Engineering Router

Follow this workflow before writing or refactoring production code to eliminate AI slop and keep abstractions pragmatic.

## 1. Match the Problem to a Pattern First

Call `xim_recommend_pattern` with a short description of the task, axis of variation, or code smell (for example: `"adding multiple client target installers without growing if-else chains"`).

- Review the recommended Design Pattern(s) **and their YAGNI Stop-Rule**.
- Do not introduce a pattern if the Stop-Rule applies.

## 2. Load Only the Relevant Playbooks

Call `xim_list_knowledge` to check available guides, then fetch only what applies in one batch via `xim_get_knowledge` (`slugs: [...]`):

- Core defaults for coding tasks: `anti-slop-guardrails`, `naming-conventions`, `clean-code-architecture`, `design-pattern-selector`.
- Pull additional domain-specific playbooks only when the task requires them.

## 3. Execute & Verify Against Anti-Slop Guardrails

Before finishing:

1. Confirm zero banned junk drawers (`utils.ts`, `helpers.ts`), zero pass-through wrappers, and zero `I`-prefixed interfaces.
2. Confirm I/O and framework details stay behind adapter boundaries, not inside domain logic.
3. Run the project's quality gates (`typecheck`, `lint`, `format`, and `test`) and verify they pass cleanly.
