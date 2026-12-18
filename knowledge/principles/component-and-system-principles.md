---
title: Component, Package & System Evolution Principles
category: principle
tags:
  [principles, components, packaging, rep, ccp, crp, adp, sdp, sap, polp, postels-law, hyrums-law]
summary: Canonical catalog of Clean Architecture's 6 Component Principles (REP, CCP, CRP, ADP, SDP, SAP) plus PoLP, Postel's Law, Hyrum's Law, and Chesterton's Fence.
isCore: false
patterns:
  - patternName: Acyclic Dependencies Principle (ADP)
    classification: Component Principle
    problemSignals:
      [
        circular import dependency cycle between packages or modules,
        mutual imports between layer A and layer B,
        spaghetti module graph,
      ]
    whenToUse: Keep the module and package dependency graph strictly a Directed Acyclic Graph (DAG) by breaking cycles with Dependency Inversion (introducing a shared domain interface) or extracting a focused shared module (Robert C. Martin).
    stopRule: Never extract a giant dumping-ground shared module just to hide a cycle—move only the minimal interface or value type both sides genuinely depend on.
  - patternName: Common Closure & Common Reuse (CCP / CRP)
    classification: Component Principle
    problemSignals:
      [
        bloated shared package pulling unneeded dependencies,
        changing one feature forces edits across many unrelated packages,
        junk drawer common module,
      ]
    whenToUse: Group files that change together for the same business reason into one module (CCP) while splitting out code that consumers do not use together so callers are not forced to depend on unrelated modules (CRP).
    stopRule: Balance CCP and CRP pragmatically—do not split every single function into its own micro-package when cohesive module grouping keeps changes localized.
---

# Component, Package & System Evolution Principles (9 Canonical Principles)

Grounded in _Clean Architecture_ (Robert C. Martin) and canonical distributed/production systems engineering principles.

## 1. Component Cohesion Principles (3 — What Belongs Together)

1. **REP (Reuse/Release Equivalence Principle):** The granule of reuse is the granule of release—classes bundled into a shareable package must belong to a coherent, versionable release unit.
2. **CCP (Common Closure Principle):** Gather into a module/component those classes that change for the same reasons and at the same times; separate those that change for different reasons (SRP at module scale).
3. **CRP (Common Reuse Principle):** Do not force users of a module/package to depend on things they do not need (ISP at module scale—prevents bloated `common/` or `shared/` packages).

> **Cohesion Tension:** `REP` and `CCP` pull modules larger for convenient change/release; `CRP` pulls modules smaller to avoid dragging unused dependencies. Good module boundaries balance all three.

## 2. Component Coupling Principles (3 — How Modules Depend on Each Other)

4. **ADP (Acyclic Dependencies Principle):** Allow zero cycles in the module/component dependency graph. Break circular imports using Dependency Inversion (`DIP`) or extracting a minimal contract.
5. **SDP (Stable Dependencies Principle):** Depend in the direction of higher stability—volatile UI/CLI/adapter modules depend on stable core domain modules, never the reverse.
6. **SAP (Stable Abstractions Principle):** A module should be as abstract as it is stable—core stable modules expose clean interfaces/types for extension, while volatile outer adapters stay concrete.

## 3. System, Security & Evolution Principles (3)

7. **PoLP (Principle of Least Privilege):** Grant every module, export, function, API token, and user the minimum visibility (`private`/`readonly`), permissions, and data access required for its job.
8. **Postel's Law (Robustness Principle — Jon Postel):** _"Be conservative in what you send, be liberal in what you accept."_ Emit strict, clean, well-typed outputs; handle backward-compatible or benign input variations gracefully at external boundaries (without violating strict schema security!).
9. **Hyrum's Law & Chesterton's Fence:** With enough consumers, every observable behavior of an interface will be depended upon (Hyrum's Law); never remove or refactor an unfamiliar constraint or guard until you understand _why_ it exists (Chesterton's Fence).
