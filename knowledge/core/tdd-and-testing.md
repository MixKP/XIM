---
title: Test-Driven Development (TDD) & Behavioral Testing Standard
category: testing
tags:
  [
    tdd,
    testing,
    red-green-refactor,
    unit-test,
    integration-test,
    fakes,
    test-pyramid,
    clean-code,
    verification-validation,
    branch-coverage,
  ]
summary: Practice strict Red-Green-Refactor TDD paired with Verification vs Validation (V&V), systematic boundary/error-path coverage (no single happy-path slop), and lightweight Fakes over fragile mocks.
isCore: true
patterns:
  - patternName: Red-Green-Refactor TDD Cycle
    classification: TDD & Testing Practice
    problemSignals:
      [
        implement feature,
        new module,
        write code,
        tdd,
        test first,
        red green refactor,
        domain logic,
        business rule,
      ]
    whenToUse: Implementing any new domain behavior, adapter contract, CLI flag, or MCP tool—write a failing behavioral test first (RED), write the minimal clean code to pass (GREEN), then clean up duplication and structure while green (REFACTOR).
    stopRule: Never write production implementation code before watching its behavioral test fail for the expected reason, and never add speculative code during GREEN that no failing test requires (YAGNI).
  - patternName: Regression-First Bug-Fix TDD
    classification: TDD & Testing Practice
    problemSignals:
      [bug fix, regression, production error, edge case bug, fix branch, unexpected failure]
    whenToUse: Fixing any defect on a fix/* branch—reproduce the exact failure in an automated test first (RED), apply the minimal root-cause fix (GREEN), and verify zero regressions.
    stopRule: Never patch a bug directly in production code without first proving you can reproduce it in a failing test.
  - patternName: Behavior Over Implementation Details (Fakes Over Fragile Mocks)
    classification: TDD & Testing Practice
    problemSignals:
      [
        mock hell,
        brittle test,
        refactor broke tests,
        spy call count,
        unit test persistence,
        test hexagonal port,
      ]
    whenToUse: Designing fast, refactoring-resilient tests—assert observable outputs, return values, and state transitions through public APIs using real domain objects and lightweight in-memory Fakes or ephemeral real temp boundaries (mkdtemp, SQLite, Testcontainers).
    stopRule: Never assert internal private method call counts (toHaveBeenCalledTimes) on collaborators you own; mock only true out-of-process external third-party boundaries, wall-clock time, or randomness.
  - patternName: First-Class Test Code & Test Pyramid Discipline
    classification: TDD & Testing Practice
    problemSignals:
      [
        slow test suite,
        flaky test,
        duplicate test boilerplate,
        any in test,
        messy beforeEach,
        test structure,
      ]
    whenToUse: Structuring tests/ across fast domain unit tests, adapter integration tests, and thin E2E smoke tests using clear Arrange-Act-Assert (Given-When-Then) and explicit factory builders (DAMP over obscure DRY).
    stopRule: Never treat test files as second-class code—ban any, unsafe casts, narrative comments, shared mutable state across tests, and arbitrary sleep() timers in tests/.
  - patternName: Verification vs Validation (V&V) & 4-Level Test Pairing
    classification: TDD & Testing Practice
    problemSignals:
      [
        verification vs validation,
        static review vs dynamic testing,
        building the product right vs right product,
        unit integration system acceptance levels,
        missing acceptance or integration tests,
      ]
    whenToUse: Pair Static Verification ("Are we building the product right?"—SRS/ADR review, strict typecheck, eslint, xim check) with Dynamic Validation ("Are we building the right product?"—Unit tests on pure domain logic, Integration tests across real/ephemeral adapters or Fakes, System workflow tests, and Given-When-Then Acceptance tests).
    stopRule: Never rely on static typechecks alone without executing dynamic behavioral tests, and never duplicate exhaustive domain branch permutations at slow E2E layers.
  - patternName: Error-Path & Branch Coverage Mandate (Eliminating Single Happy-Path Slop)
    classification: TDD & Testing Practice
    problemSignals:
      [
        ai only wrote one happy path test,
        missing negative error branch coverage,
        untested catch or failure path,
        off by one boundary bug slipped through,
        shallow unit test,
      ]
    whenToUse: Design every test suite beyond the happy path—cover valid equivalence partitions, exact boundary edges (min-1, min, max, max+1), invalid/malformed inputs, and adapter failure paths so White-Box Branch/Decision Coverage verifies both true and false outcomes (see software-testing-techniques).
    stopRule: Do not chase vanity 100% line coverage with assertion-free tests—every test must assert a meaningful observable postcondition or error contract.
---

# Test-Driven Development (TDD) & Behavioral Testing Standard

Writing tests **before** production code forces clear API design, prevents speculative AI slop (YAGNI), eliminates hidden coupling, and provides an immediate safety net against regressions and technical debt.

## 1. The Strict Red -> Green -> Refactor Loop

1. **RED (Design & Specify First):**
   - Think through the public contract, naming, input types, and precondition guardrails first.
   - Write **one** focused behavioral test (`Arrange / Given` -> `Act / When` -> `Assert / Then`) covering a single requirement or edge case.
   - Run the test suite and **watch it fail for the exact expected reason** (proving the assertion is real, not a tautology).
2. **GREEN (Minimal Clean Implementation):**
   - Write ONLY the simplest, cleanest production code required to turn the failing test green.
   - Obey **KISS** and **YAGNI**—do not add unrequested config flags, dead wrappers, or speculative abstractions.
3. **REFACTOR (Pay Down Micro-Debt Immediately While Green):**
   - With all tests green, eliminate duplication (Rule of Three), sharpen names, enforce SRP/SLAP and Hexagonal boundaries, and run `typecheck`, `lint (--max-warnings 0)`, `format:check`, and `test`.
   - Never mix a structural refactor and a new behavioral change in the same step.

## 2. Regression-First Rule on Every `fix/*` Branch

- Before modifying production code to fix a bug, write a failing automated test that reproduces the exact defect (**RED**).
- Apply the minimal root-cause fix (**GREEN**) and confirm the entire test suite passes.

## 3. Test Behavior, Not Implementation Details

- **Prefer Classical / Detroit Testing:** Test observable outputs, return values, and state transitions through public entry points.
- **Fakes & Real Ephemeral Boundaries Over Mock Hell:** Use in-memory Fakes for domain ports or real isolated temp directories (`mkdtemp`), temp Git repos, or ephemeral DB containers for adapter integration tests.
- **Avoid Fragile Call-Count Spies:** Do not assert `expect(internalHelper).toHaveBeenCalledTimes(1)`—those tests break on safe refactorings without catching real bugs. Reserve mocks/stubs strictly for unmanaged external boundaries (third-party payment APIs, external webhooks, `Clock`, randomness).

## 4. Test Pyramid & First-Class Test Hygiene

- **Pyramid Balance:** Majority fast unit/domain slice tests (milliseconds), targeted adapter integration tests against real boundaries, and a thin E2E smoke layer for critical journeys.
- **DAMP Over Clever DRY:** Prefer small explicit factory builders (e.g., `createTempRepoWithMainAndDev()`) over deeply nested mutable `beforeEach` blocks that hide what each test actually sets up.
- **Zero Test Debt:** Test files must pass the exact same strict `tsc --noEmit`, `eslint --max-warnings 0`, zero `any`, zero unsafe casts, and zero `sleep()` flake rules as `src/`.

## 5. Verification vs. Validation (V&V) & Systematic Test Case Design

- **Verification** (_"Are we building the product right?"_): Static reviews, `tsc --noEmit`, `eslint --max-warnings 0`, and `xim check`.
- **Validation** (_"Are we building the right product?"_): Dynamic execution across **Unit -> Integration -> System -> Acceptance** levels.
- Never stop at a single happy-path assertion. Fetch **`software-testing-techniques`** (`xim get qa` / `xim get bva`) for **Equivalence Partitioning (EP)**, **Robust Boundary Value Analysis ($6n + 1$)**, **Decision Tables**, **State Transition Testing**, **White-Box Basis Path / Branch / Loop Testing**, and **Top-Down Stubs vs. Bottom-Up Drivers**.
