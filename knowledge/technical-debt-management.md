---
title: Technical Debt Prevention, Think-Before-Write & Safe Paydown
category: anti-slop
tags:
  [
    technical-debt,
    anti-slop,
    refactoring,
    boy-scout-rule,
    broken-windows,
    legacy-code,
    strangler-fig,
  ]
summary: Distinguish Martin Fowler's Prudent Debt from banned Reckless/AI-Slop Debt, enforce Think-Before-Write pre-flight checks with Zero Broken Windows, and pay down legacy debt safely via Preparatory Refactoring, Boy Scout Rule, Characterization Tests, and Strangler Fig.
isCore: false
patterns:
  - patternName: Martin Fowler's Technical Debt Quadrant (Prudent vs AI Slop Debt)
    classification: Anti-Debt Practice
    problemSignals:
      [
        technical debt,
        shortcut,
        quick hack,
        temporary workaround,
        legacy mess,
        ai slop debt,
        cut corners,
      ]
    whenToUse: Evaluating any trade-off between shipping quickly and structural cleanliness so only Deliberate & Prudent scope simplifications with an explicit paydown trigger are accepted—never Reckless or Inadvertent AI Slop debt.
    stopRule: Never accept Reckless/Inadvertent debt (untyped variables, swallowed errors, broken imports, skipped validation, or lint suppressions) under the excuse of moving fast—it slows down the very next commit.
  - patternName: Think-Before-Write Pre-Flight & Zero Broken Windows
    classification: Anti-Debt Practice
    problemSignals:
      [
        broken import,
        lint warning,
        implicit any,
        unsafe cast,
        trial and error edit,
        eslint disable,
        broken window,
      ]
    whenToUse: Before creating or editing any module—resolve target layer, exact relative import depth, explicit boundary types, and upfront preconditions before touching disk, and keep warnings/errors at strict zero (--max-warnings 0).
    stopRule: Never write trial-and-error half-typed code to disk hoping the linter will tell you what to fix later, and never silence a real type or design defect with eslint-disable, @ts-ignore, or as unknown as T.
  - patternName: Preparatory Refactoring & Boy Scout Rule
    classification: Anti-Debt Practice
    problemSignals:
      [
        hard to add feature,
        tangled module,
        refactor before feature,
        boy scout rule,
        messy file,
        mixed refactor and feature,
      ]
    whenToUse: Adding a feature to an awkward module—follow Kent Beck's rule ("Make the change easy, then make the easy change") and leave touched code cleaner than you found it without unbounded scope creep.
    stopRule: Do not mix large structural refactorings and behavioral feature changes in the same commit, and do not rewrite unrelated modules outside your task slice.
  - patternName: Characterization Tests & Strangler Fig Paydown
    classification: Anti-Debt Practice
    problemSignals:
      [
        legacy code,
        untested module,
        big bang rewrite,
        risky refactor,
        replace legacy service,
        migrate architecture,
      ]
    whenToUse: Paying down entrenched legacy technical debt safely—lock existing observable behavior with Michael Feathers' Characterization Tests first, then migrate incrementally via Strangler Fig or Branch by Abstraction.
    stopRule: Never attempt an untested Big-Bang rewrite of working production logic; replace one verified seam at a time behind a stable domain port.
---

# Technical Debt Prevention, Think-Before-Write & Safe Paydown

AI slop creates **high-interest technical debt** whenever code is dumped onto disk without upfront design, strict types, or behavioral tests. Prevent debt before writing, and pay down existing debt systematically.

## 1. Martin Fowler's Technical Debt Quadrant

|              | **Deliberate**                                                                                                                                | **Inadvertent**                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Prudent**  | _"We ship a simpler linear design now and record the exact trigger to split it later."_ (Acceptable only when clean, tested, and reversible.) | _"Now we know how we should have modeled this domain."_ (Normal learning—pay down on next touch via Preparatory Refactoring.) |
| **Reckless** | _"We have no time for tests, types, or linting."_ (**Banned.**)                                                                               | _"What is layering / SRP / strict typing?"_ (**AI Slop Debt—strictly banned.**)                                               |

## 2. Think-Before-Write Pre-Flight & Zero Broken Windows

Before creating or editing any source file:

1. **Verify Architecture & Import Depth First:** Confirm which layer owns the file (`domain/`, `adapters/`, `cli/`, `mcp/`), verify exact relative import paths before writing, and confirm zero outward dependency leaks.
2. **Declare Explicit Boundary Types:** Every exported function/method declares explicit parameter and return types; never leave unannotated uninitialized `let x;` variables (implicit evolving `any`).
3. **Zero Broken Windows:** Treat every compiler error, ESLint warning (`--max-warnings 0`), skipped precondition check, and flaky test as a broken window—fix it immediately rather than leaving it for "later." Never mask real defects with `eslint-disable`, `@ts-ignore`, or `as unknown as T`.

## 3. Safe Debt Paydown Strategies

- **Preparatory Refactoring (Kent Beck):** _"Make the change easy (warning: this may be hard), then make the easy change."_ Land the structural `refactor/*` commit cleanly on green tests first, then implement the `feat/*` behavior cleanly on top.
- **Boy Scout Rule:** Leave every module you touch slightly cleaner than you found it (tighten a type, extract a repeated guard clause, remove dead code) while staying strictly inside your task's blast radius.
- **Characterization Tests (Michael Feathers):** Before refactoring untested legacy code, write Characterization Tests locking its current observable outputs so unintended regressions are caught immediately.
- **Strangler Fig / Branch by Abstraction:** Replace large legacy subsystems incrementally behind a stable domain interface—never attempt a high-risk Big-Bang rewrite.
