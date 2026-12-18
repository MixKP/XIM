---
title: Software Testing Techniques & QA Catalog (Black-Box, White-Box, Integration & V&V)
category: testing
tags:
  [
    testing-techniques,
    qa,
    black-box,
    white-box,
    equivalence-partitioning,
    boundary-value-analysis,
    bva,
    decision-table,
    state-transition,
    basis-path,
    branch-coverage,
    loop-testing,
    stubs-drivers,
    regression,
  ]
summary: Systematic Black-Box (Equivalence Partitioning, Normal/Robust/Worst-Case BVA, Decision Table, State Transition) and White-Box (Basis Path, Branch/Condition Coverage, Loop Testing) test design techniques plus Incremental Integration (Stubs/Drivers) and Smoke/Sanity/Regression QA.
isCore: false
patterns:
  - patternName: Equivalence Partitioning (EP) & Boundary Value Analysis (4n+1, Robust 6n+1, Worst-Case 5^n)
    classification: Test Design Technique
    problemSignals:
      [
        equivalence partitioning,
        boundary value analysis,
        min max off by one range input,
        valid and invalid input classes,
        robust bva 6n plus 1,
        worst case boundary combinations,
      ]
    whenToUse: Testing ranged numeric inputs, string lengths, pagination limits, ports, or enum partitions—divide inputs into valid and invalid Equivalence Partitions and test exact boundary edges (min-1, min, min+1, nominal, max-1, max, max+1) to catch off-by-one and relational operator defects deterministically.
    stopRule: Do not run exponential Worst-Case 5^n or 7^n combinations across 5+ independent fields when Robust BVA (6n + 1) plus targeted pairwise/critical-pair checks cover every real interaction.
  - patternName: Decision Table Testing (Multi-Condition Business Rule Matrices)
    classification: Test Design Technique
    problemSignals:
      [
        complex multi condition business rules,
        combinatorics decision table,
        if else rule matrix,
        pricing eligibility permission matrix,
        cause effect rule combinations,
      ]
    whenToUse: Testing business policies, configuration modes, or authorization rules where outcomes depend on combinations of multiple boolean or enum conditions—enumerate condition columns (collapsing don't-care combinations) and write one table-driven test row per distinct rule.
    stopRule: Skip formal Decision Tables for single-variable linear range checks where Equivalence Partitioning and BVA are simpler and clearer.
  - patternName: State Transition Testing (Stateful Lifecycles & Invalid-Transition Guards)
    classification: Test Design Technique
    problemSignals:
      [
        stateful workflow,
        invalid state transition sequence,
        login lockout retry counter,
        order checkout payment lifecycle,
        finite state machine testing,
      ]
    whenToUse: Testing systems whose output depends on prior history or current state (order lifecycles, auth lockouts, parsers/lexers, Git branch state)—verify both every legal transition (0-switch coverage) and critical illegal transitions (confirming rejected/fail-fast state invariants).
    stopRule: Skip State Transition tables for stateless pure transformations where output depends strictly on the current arguments.
  - patternName: White-Box Basis Path, Branch/Condition Coverage & Loop Testing
    classification: Test Design Technique
    problemSignals:
      [
        white box basis path,
        cyclomatic complexity test paths,
        branch condition coverage,
        loop testing zero one many iterations,
        untested catch or else branch,
      ]
    whenToUse: Auditing critical domain parsers, routers, and security guards—derive at least V(G) = E - N + 2P linearly independent basis paths, ensure every true/false branch and compound boolean sub-condition executes, and test loops at 0, 1, 2, typical m, max-1, max, and max+1 iterations (via npm run test:coverage).
    stopRule: Never write assertion-free tests solely to inflate coverage percentages; focus white-box coverage on meaningful domain branches and error contracts.
  - patternName: Incremental Integration (Top-Down Stubs, Bottom-Up Drivers) & Smoke / Sanity / Regression Strategy
    classification: Test Design Technique
    problemSignals:
      [
        top down stubs,
        bottom up drivers,
        smoke sanity regression integration testing,
        big bang integration failure,
        testing across hexagonal inbound outbound boundaries,
      ]
    whenToUse: Integrating multi-layer systems incrementally—use Top-Down testing with lightweight Port Stubs/Fakes to verify high-level CLI/MCP/HTTP orchestration early, Bottom-Up testing with test Drivers to verify leaf domain/repository modules first, and pair broad Smoke checks, focused Sanity checks on fixes, and full automated Regression runs before every merge.
    stopRule: Avoid Big-Bang integration where all unverified layers are wired together at once, making root-cause fault isolation slow and opaque.
---

# Software Testing Techniques & QA Catalog

This playbook complements `tdd-and-testing` with systematic **Black-Box**, **White-Box**, and **Integration QA** test-design methods so test suites catch real boundary, combinatorial, stateful, and error-path defects instead of stopping at a single happy-path case.

## 1. Verification vs. Validation (V&V) & The 4 Testing Levels

| Level              | Primary Question                                                              | Scope in Hexagonal Architecture                                                          |
| :----------------- | :---------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **1. Unit**        | Does each pure domain rule/parser behave accurately across all boundaries?    | `src/domain/` models, services, and `src/cli/class/options/` value objects               |
| **2. Integration** | Do Inbound/Outbound collaborators honor their Port contracts & error paths?   | `src/adapters/`, `src/cli/`, and `src/mcp/` tested with Fakes or isolated temp repos     |
| **3. System**      | Does the assembled application satisfy end-to-end functional & NFR contracts? | Full CLI router dispatch, MCP `InMemoryTransport` protocol, HTTP studio round-trip       |
| **4. Acceptance**  | Does the product fulfill stakeholder Given-When-Then Acceptance Criteria?     | Scenario-driven UAT / contract verification mapped directly from `requirements-and-sdlc` |

## 2. Black-Box Test Design Techniques

### 2.1 Equivalence Partitioning (EP) & Boundary Value Analysis (BVA)

Divide every input domain into **Valid** and **Invalid** Equivalence Partitions, then concentrate tests at partition boundaries where `<` vs `<=` and off-by-one bugs cluster:

| BVA Variant                                   | Test Cases for $n$ Independent Variables | Values Tested per Variable $[min, max]$                                     |
| :-------------------------------------------- | :--------------------------------------- | :-------------------------------------------------------------------------- |
| **Normal BVA**                                | $4n + 1$                                 | $min, min+1, nom, max-1, max$                                               |
| **Robust BVA (Default for Trust Boundaries)** | $6n + 1$                                 | $min-1, min, min+1, nom, max-1, max, max+1$ (+ malformed types)             |
| **Worst-Case BVA**                            | $5^n$                                    | Cartesian product of normal boundaries (use for $n = 2$ coupled inputs)     |
| **Robust Worst-Case BVA**                     | $7^n$                                    | Cartesian product including invalid boundaries (safety-critical pairs only) |

### 2.2 Decision Table Testing

Use a table-driven matrix whenever $k$ conditions combine to select actions (maximum $2^k$ rules before collapsing don't-care `-` cells). Write one explicit test row per collapsed rule so no condition combination silently falls through a default branch.

### 2.3 State Transition Testing

Model stateful entities as `(Current State, Event/Input) -> (Next State, Observable Action)`:

- Cover every **valid transition** (0-switch coverage) and key multi-step sequences (1-switch coverage).
- Explicitly test **invalid transitions** (e.g., refunding a cancelled order, committing directly on `main`, exceeding retry lockout) to prove the system fails fast without corrupting state.

## 3. White-Box Test Design Techniques

1. **Basis Path Testing (McCabe CFG):** Compute Cyclomatic Complexity $V(G) = E - N + 2P$ (`1 + decision points`) and verify at least $V(G)$ linearly independent paths.
2. **Coverage Hierarchy:**
   - **Statement Coverage ($C_0$):** Every executable line runs at least once (weakest—misses empty `else` branches).
   - **Branch / Decision Coverage ($C_1$):** Every `if`/`switch`/loop decision evaluates to both `true` and `false` (target baseline).
   - **Condition / MC/DC Coverage:** Every individual boolean sub-expression in `A && B || C` independently flips the overall outcome.
3. **Loop Testing Boundaries:** Test every loop at **0 iterations** (skip), **1 iteration**, **2 iterations**, typical **$m$ iterations**, and upper limits **$n-1, n, n+1$**.
4. **Measuring Coverage in `xim`:** Run `npm run test:coverage` to inspect V8 line, branch, and function coverage across `src/`.

## 4. Incremental Integration & QA Execution Types

- **Top-Down Integration (Stubs):** Test high-level controllers (`CliCommand`, `McpTool`) first by injecting lightweight **Stubs / Fakes** for lower-level Ports (`KnowledgeRepository`, `ArchitectureRepository`, `ConfigLoader`)—especially effective for verifying error-handling branches.
- **Bottom-Up Integration (Drivers):** Test foundational domain services and concrete repositories (`MarkdownKnowledgeRepository`, `GitCliGateway`) directly via test **Drivers** before wiring the Composition Root.
- **Smoke vs. Sanity vs. Regression:**
  - **Smoke (Build Verification):** Broad, shallow check that the build boots and core commands work (`xim doctor`).
  - **Sanity:** Narrow, deep check right after a targeted bug fix to confirm the specific defect is resolved.
  - **Regression:** Full automated test suite (`npm test`) run before every commit and merge to guarantee zero side-effects.
