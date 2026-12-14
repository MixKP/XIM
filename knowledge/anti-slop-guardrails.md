---
title: Anti-Slop Guardrails
category: anti-slop
tags: [anti-slop, code-quality, review, clean-code]
summary: Concrete rules to eliminate AI-generated code slop, dead abstractions, and fragile shortcuts.
isCore: true
---

# Anti-Slop Guardrails

AI slop happens in two opposite ways: **spaghetti shortcuts** (duplication, giant branching functions, leaked I/O) and **ceremonial over-engineering** (useless wrappers, cargo-cult abstractions). Enforce these rules on every change.

## Hard Bans

1. **No Junk-Drawer Modules:** Never create `utils.ts`, `helpers.ts`, `common.ts`, or `misc.ts`. Name every module after its real responsibility (e.g., `frontmatter-parser.ts`, `path-resolver.ts`).
2. **No Pass-Through Wrappers:** Delete functions or classes that only forward arguments to another function without adding validation, translation, or boundary isolation.
3. **No Growing Type-Switch / `if-else` Chains:** When branching on an extensible type/mode/provider appears in more than one place (or exceeds 2 distinct behaviors), replace it with a **Strategy + Registry** or **Command Handler** pattern.
4. **No Silent Error Swallowing:** Never write empty `catch {}` blocks that hide unexpected failures. Either handle a specific expected failure explicitly or rethrow with context.
5. **No `any` Escape Hatches:** Validate untrusted input (`JSON.parse`, env vars, CLI args, external APIs) at the boundary using `unknown` + schema validation (e.g., `zod`).
6. **No Commented-Out Dead Code:** Delete unused code and obsolete branches; Git preserves history.

## Verification Before Done

- Every new file has a single, clear reason to change.
- Public types and naming pass strict `typecheck`, `eslint`, and `prettier` checks with zero warnings.
- Behavior is verified by automated tests against real boundaries or lightweight fakes—never by asserting mock call counts alone.
