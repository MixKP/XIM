---
title: Core Engineering & Programming Principles (Trade-off Hierarchy)
category: principle
tags:
  [
    principles,
    kiss,
    yagni,
    dry,
    aha,
    wet,
    soc,
    slap,
    pola,
    unix-philosophy,
    clean-code,
    coupling,
    cohesion,
    modularity,
  ]
summary: Priority hierarchy balancing KISS, YAGNI, AHA/DRY, the 6-level Coupling & 7-level Cohesion spectrums, Fan-In/Fan-Out modularity, and SOLID so principles never collide into over-engineering or spaghetti.
isCore: true
patterns:
  - patternName: Control, Stamp & Common Coupling Elimination
    classification: Software Design Principle
    problemSignals:
      [
        boolean flag parameter controlling function flow,
        control coupling,
        stamp coupling passing bloated whole object when few fields needed,
        common coupling shared global mutable state,
        content coupling reaching into private internals,
      ]
    whenToUse: Eliminate tight inter-module coupling along the 6-level Coupling Spectrum—prefer pure Data Coupling (passing only required primitives or narrow value objects), split boolean mode-flag functions into separate focused methods or polymorphic strategies (eliminating Control Coupling), pass narrow interfaces or fields instead of God objects (eliminating Stamp Coupling), and ban mutable globals (eliminating Common and Content Coupling).
    stopRule: Do not explode a cohesive 3-field domain Value Object into scattered positional primitives when all fields genuinely travel together as one domain concept.
  - patternName: Functional Cohesion over Coincidental & Logical Cohesion
    classification: Software Design Principle
    problemSignals:
      [
        coincidental cohesion,
        logical cohesion,
        temporal cohesion,
        unrelated functions dumped in one module,
        multi-purpose mode-switched utility class,
        low cohesion module,
      ]
    whenToUse: Design every module and class for Functional Cohesion (every element collaborates toward one well-defined responsibility) or Sequential/Communicational Cohesion—never group unrelated helpers by accident (Coincidental Cohesion, e.g., utils.ts) or bundle distinct operations behind a mode flag (Logical Cohesion).
    stopRule: Do not split tightly related private helper steps of one algorithm across 5 tiny files when keeping them inside one functionally cohesive module preserves readability.
  - patternName: Balanced Modularity (High Fan-In, Controlled Fan-Out)
    classification: Software Design Principle
    problemSignals:
      [
        high fan-out god orchestrator importing too many modules,
        fragile coordinator with excessive dependencies,
        ripple effect across callers,
        fan-in fan-out imbalance,
      ]
    whenToUse: Shape module dependency hierarchies for High Fan-In on stable, reusable leaf domain primitives (many callers, near-zero outbound dependencies) and Controlled Fan-Out (< 6 direct collaborators) on orchestrators—decomposing overloaded coordinators via Facade, Mediator, or focused sub-services.
    stopRule: Do not introduce artificial pass-through middlemen solely to lower Fan-Out numbers when a Composition Root (main.ts or app.ts) is simply wiring startup dependencies.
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

## 3. The 6-Level Coupling & 7-Level Cohesion Spectrums (+ Fan-In / Fan-Out)

### Coupling Spectrum (Lowest/Best -> Highest/Worst)

| Rank | Coupling Type         | What It Looks Like                                                                | Engineering Action                                                       |
| :--- | :-------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| 1    | **Data Coupling**     | Modules pass only the exact primitive arguments or narrow Value Objects needed    | **Target default**                                                       |
| 2    | **Stamp Coupling**    | Passing a bloated whole record/request when the callee only reads 1–2 fields      | Narrow parameter to a focused interface or only required fields          |
| 3    | **Control Coupling**  | Passing a boolean/mode flag (`isAdmin`, `mode`) that dictates callee control flow | Split into distinct methods or replace branching with GoF Strategy       |
| 4    | **External Coupling** | Multiple modules directly bind to an external protocol, file layout, or SDK       | Isolate behind a Domain Port + single Outbound Adapter                   |
| 5    | **Common Coupling**   | Multiple modules read and mutate shared global state / mutable singletons         | Eliminate mutable globals; pass immutable state or inject state via DI   |
| 6    | **Content Coupling**  | One module directly reaches into or mutates another module's private internals    | **Strictly forbidden**—enforce `private` encapsulation and explicit APIs |

### Cohesion Spectrum (Highest/Best -> Lowest/Worst)

| Rank | Cohesion Type                | What It Means                                                                 | Engineering Action                                                      |
| :--- | :--------------------------- | :---------------------------------------------------------------------------- | :---------------------------------------------------------------------- |
| 1    | **Functional Cohesion**      | Every member collaborates toward one single, well-defined responsibility      | **Target default**                                                      |
| 2    | **Sequential Cohesion**      | Output of one step directly feeds the input of the next step in a pipeline    | Acceptable for focused parsers, compilers, and transformation pipelines |
| 3    | **Communicational Cohesion** | Operations operate on the same core data structure or aggregate               | Acceptable for Repositories and cohesive domain services                |
| 4    | **Procedural Cohesion**      | Grouped only because steps run in a fixed sequence without sharing core data  | Split into separate domain steps orchestrated by a thin coordinator     |
| 5    | **Temporal Cohesion**        | Grouped only because tasks happen at the same time (e.g., `onStartup()`)      | Delegate to dedicated services; keep startup wiring strictly in `bin`   |
| 6    | **Logical Cohesion**         | Unrelated operations bundled behind a mode `switch` (`handle(type, payload)`) | Split into separate cohesive commands or polymorphic Strategy classes   |
| 7    | **Coincidental Cohesion**    | Random unrelated helpers dumped into `utils.ts`, `helpers.ts`, or `common.ts` | **Strictly forbidden**—extract each responsibility into a named module  |

### Modularity: Fan-In vs. Fan-Out

- **Fan-In (Incoming Dependents):** High Fan-In on pure, stable leaf modules (`domain/` value objects, pure parsers) is healthy reuse—treat high Fan-In modules as stable contracts to avoid ripple effects.
- **Fan-Out (Outgoing Dependencies):** Keep orchestrator Fan-Out controlled (`< 6` direct collaborators outside the Composition Root). Excessive Fan-Out signals a God coordinator that should be decomposed via Facade, Mediator, or focused sub-modules.

## 4. Deep-Dive Principle & Design Catalogs (Load On Demand)

| Catalog                                            | Covers                                                                                                                                                                               | Playbook Slug                     |
| :------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| **OOP, Functional & Boundary Principles (24)**     | SOLID (5), GRASP (9), Composition over Inheritance, Tell Don't Ask, Law of Demeter, Hollywood, CQS, Functional Core / Imperative Shell, Fail-Fast, Parse Don't Validate, Idempotency | `oop-and-functional-principles`   |
| **Component, Package & System Principles (9)**     | Clean Architecture Component Cohesion (REP, CCP, CRP) & Coupling (ADP, SDP, SAP), Principle of Least Privilege, Postel's Law, Hyrum's Law & Chesterton's Fence                       | `component-and-system-principles` |
| **Software Design, FOD/OOD, DFD, UML & UI UX (5)** | Architectural vs Detailed Design, FOD vs OOD, Structure Charts, DFD Level 0/1 Balancing & Anomalies, UML Sequence/State Machine diagrams, Mandel/Shneiderman UI & CLI Golden Rules   | `software-design-and-modeling`    |
