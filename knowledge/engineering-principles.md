---
title: Core Engineering & Programming Principles (Trade-off Hierarchy)
category: principle
tags: [principles, kiss, yagni, dry, aha, wet, soc, slap, pola, unix-philosophy, clean-code]
summary: Priority hierarchy balancing KISS, YAGNI, AHA/DRY, High Cohesion, Low Coupling, and SOLID so principles never collide into over-engineering or spaghetti.
isCore: true
---

# Core Engineering & Programming Principles

Principles are most effective when ordered by a clear **Trade-off Hierarchy**—otherwise `SOLID` and `DRY` collide with `KISS`, `YAGNI`, and `Low Coupling`.

## 1. The 4-Tier Trade-off Priority Rule

When two principles conflict, resolve them in this order:

1. **Correctness, Boundary Safety & Least Privilege:** `Fail-Fast`, `Parse, Don't Validate`, `PoLP`, and `Chesterton's Fence` always win first.
2. **Cohesion, Coupling & Acyclic Boundaries:** `High Cohesion`, `Low Coupling`, `Separation of Concerns (SoC)`, and `Acyclic Dependencies (ADP)` govern module boundaries.
3. **Simplicity Brakes Beat Speculative Extensibility:** `KISS`, `YAGNI`, and `AHA / Rule of Three` override speculative `OCP`/`DIP` abstractions until an I/O seam or a 3rd proven variation demands abstraction.
4. **Behavioral Predictability:** `POLA`, `CQS`, `SLAP`, `Law of Demeter`, `Tell, Don't Ask`, and `Immutability` govern function and object design.

## 2. Ten Core Simplicity, Abstraction & Craftsmanship Principles

1. **KISS (Keep It Simple, Stupid):** Prefer the clearest, most direct solution that satisfies real requirements without unnecessary machinery.
2. **YAGNI (You Aren't Gonna Need It — XP / Ron Jeffries):** Never build extension points, flags, or layers for hypothetical future requirements.
3. **True DRY (Don't Repeat Yourself — Hunt & Thomas):** Every piece of _domain knowledge_ must have a single authoritative representation. Do not confuse accidental code similarity across unrelated modules with knowledge duplication.
4. **WET / Rule of Three / AHA (Avoid Hasty Abstractions — Fowler, Metz, Dodds):** Duplication is far cheaper than the wrong abstraction. Allow incidental code duplication twice; abstract on the 3rd occurrence once the true axis of variation is clear.
5. **Separation of Concerns (SoC — Edsger W. Dijkstra):** Partition code so each module addresses one distinct concern (domain policy, persistence, transport, presentation).
6. **SLAP (Single Level of Abstraction Principle — Neal Ford / Kent Beck):** Keep every statement inside a function at the same conceptual level—do not mix high-level workflow orchestration with raw bit/string parsing in one block.
7. **POLA (Principle of Least Astonishment / Surprise):** Behavior must match what a reader predicts from the name and signature—zero hidden side effects.
8. **Unix Philosophy (McIlroy / Thompson):** Make each component do one thing well and compose small units through simple, explicit contracts.
9. **Boy Scout Rule (Robert C. Martin):** Leave touched code slightly cleaner than you found it, scoped strictly to files relevant to your task (no unrelated diff churn).
10. **Avoid Premature Optimization (Donald Knuth / Kent Beck):** Make it work, make it right, then optimize measured bottlenecks—never sacrifice readability for unmeasured micro-optimizations.

## 3. Deep-Dive Principle Catalogs (Load On Demand)

| Catalog                                        | Covers                                                                                                                                                                               | Playbook Slug                     |
| :--------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| **OOP, Functional & Boundary Principles (24)** | SOLID (5), GRASP (9), Composition over Inheritance, Tell Don't Ask, Law of Demeter, Hollywood, CQS, Functional Core / Imperative Shell, Fail-Fast, Parse Don't Validate, Idempotency | `oop-and-functional-principles`   |
| **Component, Package & System Principles (9)** | Clean Architecture Component Cohesion (REP, CCP, CRP) & Coupling (ADP, SDP, SAP), Principle of Least Privilege, Postel's Law, Hyrum's Law & Chesterton's Fence                       | `component-and-system-principles` |
