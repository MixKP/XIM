---
title: Anti-Slop Guardrails
category: anti-slop
tags: [anti-slop, code-quality, review, clean-code, validation, srp]
summary: Concrete rules to eliminate AI-generated code slop, silent error swallowing, dead abstractions, and multi-purpose methods.
isCore: true
---

# Anti-Slop Guardrails

AI slop happens in two opposite ways: **spaghetti shortcuts** (duplication, giant branching functions, leaked I/O) and **ceremonial over-engineering** (useless wrappers, cargo-cult abstractions). Enforce these rules on every change.

## Hard Bans

1. **No Junk-Drawer Modules:** Never create `utils.ts`, `helpers.ts`, `common.ts`, or `misc.ts`. Name every module after its real responsibility (e.g., `frontmatter-parser.ts`, `filesystem-path.ts`).
2. **No Pass-Through Wrappers:** Delete functions or classes that only forward arguments to another function without adding validation, translation, or boundary isolation.
3. **No Growing Type-Switch / `if-else` Chains:** When branching on an extensible type/mode/provider appears in more than one place (or exceeds 2 distinct behaviors), replace it with a **Strategy + Registry** or **Command Handler** pattern.
4. **Validate Preconditions Before Action (No Broad `try/catch` Control Flow):** Check inputs, file existence, and invariants upfront via Guard Clauses _before_ performing side effects. Never write broad `catch {}` blocks that swallow parse/validation failures and risk corrupting user files—handle only specific expected error codes (such as `ENOENT`) and fail fast with clear context.
5. **One Method = One Responsibility (`SRP` & `SLAP`) + Composable Reuse:** Keep every function/method focused on one job at a single level of abstraction. When a well-defined operation repeats across 3 places (Rule of Three), extract it into a named, reusable unit.
6. **No `any` Escape Hatches:** Validate untrusted input (`JSON.parse`, env vars, CLI args, external APIs) at the boundary using `unknown` + schema validation (e.g., `zod`).
7. **Self-Documenting Code Only (No Explanatory Comments):** Do not write `//` or `/* */` comments to explain _what_, _how_, or _where_ code works—express intent directly through clear file names, `verb + noun` method names, and small single-purpose functions. Only strictly required runtime directives (such as `#!/usr/bin/env node` on a CLI entry file) or unavoidable external constraint warnings that code cannot express are permitted.
8. **No Commented-Out Dead Code or Dead Config:** Delete unused code, dead config flags, and obsolete branches; Git preserves history.
9. **Think-Before-Write & Zero Technical Debt Shortcuts:** Verify layer placement, exact relative import paths, explicit boundary types, and preconditions _before_ writing files to disk. Ban unannotated implicit-`any` variables (`let x;`), trial-and-error broken writes, and lint-suppression escape hatches (`eslint-disable`, `@ts-ignore`). See `technical-debt-management` and `tdd-and-testing`.
10. **Canonical 5-Zone Intra-File Module Structure (Zero Static Constants Inside Functions):** Order every module consistently from top to bottom: **(1) Imports -> (2) Types & Interfaces -> (3) Module-Level `UPPER_SNAKE_CASE` Constants, Schemas, Regexes & Lookup Tables -> (4) Pure Module Helpers -> (5) Exported Class or Primary Public Functions**. Never declare static arrays, lookup objects, prompt choice lists, style strings, regex literals, Zod schemas, or reusable helper closures inside functions, methods, or loops—functions should only hold variables computed from runtime inputs.

## Verification Before Done

- New behavior and bug fixes follow **TDD (Red -> Green -> Refactor)** (`tdd-and-testing`): failing behavioral test first, minimal clean implementation second, refactor while green.
- Every new file and method has a single, clear reason to change.
- Public types and naming pass strict `typecheck`, `eslint --max-warnings 0`, and `prettier` checks with zero warnings and zero `any`.
- Behavior is verified by automated tests against real boundaries or lightweight fakes—never by asserting mock call counts alone.
