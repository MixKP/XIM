---
title: Software Design Process, FOD vs OOD, DFD, UML Modeling & UI/CLI Golden Rules
category: architecture
tags:
  [
    software-design,
    modeling,
    fod,
    ood,
    modularity,
    fan-in,
    fan-out,
    dfd,
    data-flow,
    structure-chart,
    uml,
    sequence-diagram,
    state-machine,
    ui-design,
    cli-ux,
  ]
summary: Translate SRS requirements into verified Architectural and Detailed Designs using FOD vs OOD selection, Structure Chart Fan-In/Fan-Out bounds, DFD Level 0/1 balancing, UML Structural + Behavioral diagrams, and Mandel/Shneiderman UI & CLI Golden Rules.
isCore: false
patterns:
  - patternName: Function-Oriented vs Object-Oriented Design Selection (FOD vs OOD)
    classification: Software Design & Modeling
    problemSignals:
      [
        function oriented design vs object oriented design,
        stateless transformation pipeline vs stateful class,
        exporting unnecessary stateless classes,
        choosing classes vs functions,
        fod vs ood,
      ]
    whenToUse: Combine Function-Oriented Design (pure deterministic data transformations, stateless domain services encapsulated privately behind a single module/singleton interface) with Object-Oriented Design (exporting classes when encapsulating instance state, lifecycle invariants, single-level inheritance, or Dependency Injection polymorphism across ports and adapters).
    stopRule: Never export ceremonial 3-way wrappers (class + singleton + standalone pass-through functions) for stateless logic, and never force mutable OOP state onto pure input-to-output transformations.
  - patternName: Data Flow Diagram (DFD Level 0/1) Balancing & Anomaly Audit
    classification: Software Design & Modeling
    problemSignals:
      [
        data flow diagram,
        dfd balancing,
        black hole process,
        miracle process,
        grey hole,
        direct frontend to database access,
        passive data store to data store flow,
      ]
    whenToUse: Model information movement across External Entities, Processes, Data Flows, and Data Stores from Level 0 (Context) to Level 1+ decomposition—enforcing DFD Balancing (parent inflows/outflows match child diagrams), mediating every Data Store access through an active Process, and eliminating Black Hole (inputs, 0 outputs), Miracle (0 inputs, outputs), and Grey Hole anomalies.
    stopRule: Skip multi-level formal DFD paperwork for simple local in-memory transformations where typed function signatures already express data flow unambiguously.
  - patternName: UML Behavioral Modeling (Sequence & State Machine Diagrams)
    classification: Software Design & Modeling
    problemSignals:
      [
        async multi-service workflow,
        race condition or webhook retry flow,
        complex state transitions,
        lifecycle state machine,
        sequence diagram,
        state diagram,
        behavioral uml modeling,
      ]
    whenToUse: Pair static component architecture (xim arch) with dynamic UML Behavioral diagrams in Mermaid—use a Sequence Diagram (sequenceDiagram) for multi-actor async calls, retries, timeouts, and auth handshakes, and a State Machine Diagram (stateDiagram-v2) for entities with strict lifecycle transitions and invalid-state guards.
    stopRule: Do not draw UML Class or Sequence diagrams for trivial single-function synchronous CRUD handlers with linear control flow.
  - patternName: Structure Chart & Fan-In / Fan-Out Decomposition
    classification: Software Design & Modeling
    problemSignals:
      [
        architectural vs detailed low-level design,
        structure chart decomposition,
        god module coordinating too many tasks,
        fan-out threshold exceeded,
        top-down module partitioning,
      ]
    whenToUse: Bridge Architectural Design (subsystems, layers, ports) to Detailed Design (module contracts, algorithms, data structures) by partitioning coordinators so high-level modules keep Fan-Out < 6 while reusable low-level domain/utility primitives maximize Fan-In with zero upward dependencies.
    stopRule: Do not create deep call-tree pyramids of 1-line pass-through functions that obscure execution flow without encapsulating a real decision.
  - patternName: User Interface & CLI UX Golden Rules (Mandel & Shneiderman)
    classification: Software Design & Modeling
    problemSignals:
      [
        user interface design,
        cli usability,
        cryptic flags,
        high user memory load,
        destructive action without preview,
        inconsistent error messages,
        ui ux golden rules,
      ]
    whenToUse: Design every Web UI and human-facing CLI around Theo Mandel's 3 Golden Rules and Shneiderman's 8 Rules—(1) Place the User in Control (reversible actions, --dry-run previews, non-destructive defaults), (2) Reduce Short-Term Memory Load (recognition over recall, interactive prompts, sensible defaults, progressive help), and (3) Maintain Consistency (uniform verbs, predictable exit codes, actionable feedback).
    stopRule: Never hide deterministic non-interactive flags needed by CI pipelines and AI agents when adding human-friendly interactive prompts—support both seamlessly.
---

# Software Design Process, FOD vs OOD, DFD, UML Modeling & UI/CLI Golden Rules

Software Design translates validated Requirements (`requirements-and-sdlc`) into a maintainable, low-coupling, high-cohesion engineering blueprint before implementation begins.

## 1. Two Design Levels & FOD vs. OOD Selection Matrix

1. **Architectural Design (High-Level):** Partitions the system into subsystems, layers, ports, external actors, and data stores (`xim arch` / `architectural-styles`).
2. **Detailed Design (Low-Level):** Specifies exact module contracts, data models, algorithms, state invariants, and error outcomes.

| Design Paradigm                    | Core Mental Model                                | Best Fit in Modern Codebases                                                                       | Anti-Pattern to Avoid                                            |
| :--------------------------------- | :----------------------------------------------- | :------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------- |
| **Function-Oriented Design (FOD)** | Top-down data transformation (`input -> output`) | Pure domain calculators, parsers, renderers, validators, and stateless services (singleton object) | Global mutable state (`Common Coupling`) or dumping into `utils` |
| **Object-Oriented Design (OOD)**   | Collaborating objects binding state + behavior   | Stateful value/options objects, polymorphic Ports/Adapters, Repositories, Commands, and Strategies | Exporting stateless classes with 3-way redundant pass-throughs   |

## 2. Modularity, Structure Charts & Fan-In / Fan-Out Metrics

A **Structure Chart** decomposes a top-level workflow into black-box modules connected by clean data couples (never control flags):

- **Maximize Fan-In on Leaf Primitives:** Pure domain models, parsers, and formatters should be called by many consumers while depending on near-zero outbound modules.
- **Bound Fan-Out on Coordinators (`< 6`):** When a single component or service depends directly on `>= 6` distinct collaborators, decompose it using a Facade, Mediator, or cohesive sub-services. `xim arch` / `xim_read_architecture` automatically flags **High Fan-Out coupling (`Fan-Out >= 6`)** and **Circular dependency (ADP violation)** cycles.

## 3. Data Flow Diagrams (DFD Level 0 -> Level 1), Balancing & Anomaly Rules

A **Data Flow Diagram (DFD)** models how information moves through four primitives: **External Entity**, **Process**, **Data Flow**, and **Data Store**.

1. **Level 0 (Context Diagram):** Shows the entire system as one single process interacting with External Entities—establishes the exact trust boundary.
2. **Level 1+ (Decomposition) & DFD Balancing:** Every data inflow and outflow entering or leaving a parent process **must match** the exact inputs and outputs of its child decomposed diagram.
3. **Mandatory Structural Rules (Enforced by `xim arch`):**
   - **No Direct External/Frontend -> Data Store Flow:** External actors and frontend clients must always pass through an active Process (API/Gateway/Service) that validates auth and invariants.
   - **No Direct Data Store -> Data Store Flow:** Passive databases/caches never transfer data directly without an active Process/Worker mediating the transformation.
4. **Process Anomaly Checklist:**
   - **Black Hole:** Process receives inputs but produces zero outputs (data silently vanishes).
   - **Miracle:** Process produces outputs with zero inputs (data conjured from nowhere).
   - **Grey Hole:** Process inputs are logically insufficient to produce its declared outputs.

## 4. UML Structural vs. Behavioral Modeling (Pairing Mermaid with `xim arch`)

Use **Structural Diagrams** (`xim arch` draw.io component/system diagrams) to lock static layer boundaries, and pair them with **UML Behavioral Diagrams** (Mermaid) whenever time, concurrency, or state transitions carry risk:

### Sequence Diagram (Multi-Service Async / Retry / Auth Flows)

```mermaid
sequenceDiagram
  participant Client
  participant Api as Orders API
  participant Domain as Order Policy
  participant Repo as Order Repository
  Client->>Api: POST /orders (Idempotency-Key)
  Api->>Domain: validateAndCreate(dto)
  Domain-->>Api: ValidatedOrder
  Api->>Repo: saveIdempotent(order)
  Repo-->>Api: OrderReceipt
  Api-->>Client: 201 Created
```

### State Machine Diagram (Strict Entity Lifecycle & Invalid-State Guards)

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted: submit()
  Submitted --> Paid: confirmPayment()
  Submitted --> Cancelled: cancel()
  Paid --> Refunded: refund()
  Cancelled --> [*]
  Refunded --> [*]
```

## 5. User Interface & Human-CLI UX Golden Rules (Mandel & Shneiderman)

Apply **Theo Mandel's 3 Golden Rules** and **Ben Shneiderman's 8 Rules** to every Web UI and human-facing CLI:

1. **Place the User in Control:** Support reversible actions, `--dry-run` / preview modes before destructive writes, safe non-destructive defaults, and clear cancellation paths.
2. **Reduce Short-Term Memory Load:** Favor recognition over recall—provide progressive `help`, interactive prompts/menus when flags are omitted, clear defaults, and concise summaries instead of forcing users to memorize arcane flags.
3. **Make the Interface Consistent:** Keep verbs, option names, error formats, and exit codes uniform across every command and screen, while providing immediate, informative feedback and preserving deterministic non-interactive flags for CI and AI agents.
