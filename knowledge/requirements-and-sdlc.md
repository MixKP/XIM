---
title: Software Requirements Engineering, Quality Attributes (NFRs) & SDLC Discipline
category: workflow
tags:
  [
    requirements,
    sdlc,
    srs,
    nfr,
    quality-attributes,
    acceptance-criteria,
    given-when-then,
    feasibility,
    v-model,
    spiral,
    agile,
    adr,
    traceability,
  ]
summary: Engineer complete Software Products (not throwaway scripts) using TELOS feasibility, IEEE SRS validation, Operational/Transitional/Maintenance NFRs, Given-When-Then Acceptance Criteria, V-Model test pairing, iterative slices, and ADRs.
isCore: true
patterns:
  - patternName: Ambiguity Elimination & IEEE SRS Validation
    classification: Requirements & SDLC Practice
    problemSignals:
      [
        ambiguous requirement,
        unclear spec,
        vague feature request,
        missing edge cases,
        contradictory requirements,
        srs validation,
        requirements validation,
      ]
    whenToUse: Receiving a vague, incomplete, or potentially contradictory feature request—validate requirements against the 8 IEEE 830 / ISO 29148 SRS criteria (Correct, Unambiguous, Complete, Consistent, Prioritized, Verifiable, Modifiable, Traceable) and clarify edge cases or prototype visually via xim arch before coding.
    stopRule: Never silently invent business policies, error-handling semantics, or security rules when requirements are genuinely ambiguous; ask concise clarifying questions or confirm a visual prototype first.
  - patternName: Testable Acceptance Criteria (3C User Stories & Given-When-Then)
    classification: Requirements & SDLC Practice
    problemSignals:
      [
        user story,
        acceptance criteria,
        given when then,
        definition of done,
        scope creep,
        feature specification,
        requirement traceability,
      ]
    whenToUse: Translating stakeholder needs into an implementable engineering slice—express scope via Agile 3C (Card, Conversation, Confirmation) with objective Given-When-Then Acceptance Criteria and forward Requirement Traceability (RTM) from Requirement to Design to Code to Automated Test.
    stopRule: Never begin coding without at least one objective, pass/fail Acceptance Criterion per functional slice, and never add unrequested features that cannot trace back to a confirmed requirement (YAGNI).
  - patternName: Non-Functional Requirements (NFR) & Product Quality Triad Gate
    classification: Requirements & SDLC Practice
    problemSignals:
      [
        non-functional requirements,
        nfr,
        quality attributes,
        production readiness,
        scalability security reliability,
        sla latency throughput,
        program vs software product,
      ]
    whenToUse: Moving beyond a throwaway single-path script into a production Software Product—explicitly verify Operational (Correctness, Reliability, Efficiency, Security, Usability), Transitional (Portability, Interoperability, Reusability, Adaptability), and Maintenance (Modularity, Maintainability, Flexibility, Testability) quality attributes before finalizing design.
    stopRule: Never ship a feature that satisfies only happy-path Functional Requirements while ignoring trust-boundary security, payload/pagination bounds, timeouts, idempotency, or actionable error reporting.
  - patternName: SDLC Model Selection (Iterative Slice, V-Model Pairing & Risk-First Spiral)
    classification: Requirements & SDLC Practice
    problemSignals:
      [
        sdlc,
        big bang implementation,
        large risky project,
        high technical uncertainty,
        prototype vs production,
        v-model,
        spiral model,
        feasibility study,
      ]
    whenToUse: Planning execution for a new system or multi-step change—run a quick TELOS Feasibility check (Technical, Economic, Legal, Operational, Schedule), deliver in green-tested Iterative Vertical Slices by default, apply V-Model test pairing across every specification level, and use Risk-First Spiral prototyping when technical or domain uncertainty is high.
    stopRule: Never execute a Big-Bang Waterfall dump of thousands of untested lines across many files at once; validate the riskiest assumption first and ship small verified increments onto dev.
  - patternName: Lightweight Architecture Decision Record (ADR)
    classification: Requirements & SDLC Practice
    problemSignals:
      [
        architecture decision,
        adr,
        trade-off decision,
        technology choice,
        breaking architectural change,
        record design rationale,
      ]
    whenToUse: Making a non-obvious architectural, protocol, schema, or technology trade-off—record Context, Considered Options, Decision & YAGNI Rationale, and Consequences/Revisit Trigger in docs/adr/NNNN-title.md, a PR description, or a commit body.
    stopRule: Never dump architectural rationale into narrative source-code comments, and skip standalone ADR files for routine local implementation details that are trivial to reverse.
---

# Software Requirements Engineering, Quality Attributes (NFRs) & SDLC Discipline

Great software engineers do not jump blindly from a vague prompt into code. Grounded in Software Engineering fundamentals (IEEE 830 / ISO/IEC/IEEE 29148, TELOS Feasibility, Agile 3C, V-Model Verification-Validation, and Spiral Risk Analysis), this playbook defines how to engineer **complete Software Products** rather than fragile throwaway scripts.

## 1. Program vs. Engineered Software Product (3-Dimensional Quality Triad)

A **Program** is a single set of instructions solving one happy-path task for one person. An engineered **Software Product** satisfies three orthogonal quality dimensions:

| Dimension        | What It Measures                             | Core Quality Attributes                                                           |
| :--------------- | :------------------------------------------- | :-------------------------------------------------------------------------------- |
| **Operational**  | Runtime correctness, safety, and experience  | Correctness, Functionality, Reliability, Efficiency, Security & Safety, Usability |
| **Transitional** | Adaptation across platforms and integrations | Portability, Interoperability (explicit contracts), Reusability, Adaptability     |
| **Maintenance**  | Cost and safety of long-term evolution       | Maintainability, Modularity, Flexibility, Testability                             |

## 2. The 6-Step Requirements Engineering Pipeline & TELOS Feasibility

1. **TELOS Feasibility Gate (Before Committing Effort):**
   - **Technical:** Does the target stack, runtime, or external API support the requirement without brittle hacks?
   - **Economic:** Does the value justify the implementation, token, compute, and ongoing maintenance cost?
   - **Legal / Compliance:** Are there licensing, privacy (PII), security, or sandbox/permission constraints?
   - **Operational:** Does the workflow fit how humans and AI agents actually operate, debug, and roll back?
   - **Schedule:** Can the work be sliced into small, independently verifiable increments?
2. **Elicitation & Ambiguity Elimination:**
   - Flag vague words immediately (`fast`, `secure`, `handle errors nicely`, `sync automatically`, `scalable`) and turn them into measurable bounds or explicit behaviors.
   - Surface missing failure paths upfront: empty/null inputs, duplicate submissions, timeouts, unauthorized callers, and partial writes.
   - When visual or structural ambiguity is high, build a fast architecture prototype via `xim_design_architecture` / `xim arch` to confirm shared understanding before writing production code.
3. **Analysis & Conflict Resolution:**
   - Separate **Functional Requirements (FRs — what the system does)** from **Non-Functional Requirements (NFRs — how well it performs and constrains behavior)** and resolve contradictory rules before designing.
4. **Specification via Agile 3C & Given-When-Then:**
   - **Card:** _As a `<role>`, I want `<capability>` so that `<measurable outcome>`._
   - **Conversation:** Clarify boundary conditions, trade-offs, and non-goals (`Won't` list to prevent scope creep).
   - **Confirmation (Acceptance Criteria):**
     - **Given** `<explicit precondition / initial state>`
     - **When** `<observable trigger / input>`
     - **Then** `<verifiable output, state transition, or error contract>`
5. **IEEE 830 / ISO 29148 SRS Validation (8 Quality Criteria):**
   - **Correct** (matches real stakeholder intent), **Unambiguous** (single interpretation), **Complete** (happy path + edge/error paths, zero critical `TBD`s), **Consistent** (uniform glossary, zero contradictions), **Prioritized** (`Must` / `Should` / `Won't`), **Verifiable** (objective automated test possible), **Modifiable**, and **Traceable**.
6. **Lightweight Requirement Traceability Matrix (RTM):**
   - **Forward Traceability:** `Requirement / Acceptance Criterion -> Architecture Node (xim arch) -> Code Module -> Automated Test`.
   - **Backward Traceability:** Every production module, flag, and config option must trace back to a confirmed requirement—delete unrequested speculative code (YAGNI).

## 3. Non-Functional Requirements (NFRs / Quality Attributes Gate)

Before finalizing design or writing code, verify the applicable NFR boundaries:

1. **Security & Trust Boundaries:** Deny-by-default AuthN/AuthZ, strict input parsing at trust boundaries (`zod`, Pydantic, typed DTOs), path-traversal/injection prevention, and zero secret leaks in logs or commits.
2. **Reliability, Idempotency & Fault Tolerance:** Explicit timeouts on external I/O, idempotency keys or safe retries on mutating requests, atomic state updates, and deterministic failure recovery.
3. **Performance & Resource Bounds:** Cap request payload sizes, paginate list queries, avoid unbounded in-memory accumulation, and watch for accidental `O(n^2)` scans or N+1 I/O loops.
4. **Observability & Operability:** Return actionable structured errors without leaking sensitive internals, provide health diagnostics (`doctor`), and emit deterministic CLI/API status codes.
5. **Portability & Maintainability:** Externalize environment-specific paths/URLs into configuration and keep `domain/` completely isolated from OS, filesystem, network, and framework details.

## 4. Pragmatic SDLC Model Selector (Preventing Big-Bang AI Slop)

| SDLC Model                                   | When to Use                                                                                    | Execution Rule in `xim`                                                                                       |
| :------------------------------------------- | :--------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Iterative & Incremental Slices (Default)** | Most product features, APIs, CLIs, and refactors where fast feedback reduces risk              | Deliver vertical green-tested slices (`feat/<slice> -> dev`); never dump giant untested changesets            |
| **V-Model (Verification & Validation)**      | Clear contracts where every specification level must map to a matching automated test level    | Pair Acceptance Criteria <-> E2E/Contract tests, Architecture <-> Integration/`xim check`, Logic <-> TDD Unit |
| **Risk-Driven Spiral & Prototyping**         | High technical uncertainty, unfamiliar integrations, or evolving multi-service system design   | Run 4 quadrants: Objectives -> Risk Analysis -> Spike/`xim arch` Prototype -> Human Evaluation first          |
| **Strict Upfront Specification Gate**        | Public protocols, irreversible DB migrations, auth/billing invariants, or regulated compliance | Lock and approve SRS/schema/ADR upfront before writing production code                                        |

## 5. Lightweight Architecture Decision Records (ADR)

When a requirement triggers a non-obvious architectural, protocol, schema, or technology choice, record a concise ADR in `docs/adr/NNNN-<kebab-title>.md`, the PR description, or the commit body (never as narrative code comments):

1. **Context:** The functional/NFR constraint forcing the decision.
2. **Options Considered:** 2–3 realistic alternatives with concrete trade-offs.
3. **Decision & YAGNI Rationale:** What we chose and why simpler/heavier alternatives were rejected.
4. **Consequences & Revisit Trigger:** Operational impacts and the exact measurable signal that would justify revisiting the choice later.
