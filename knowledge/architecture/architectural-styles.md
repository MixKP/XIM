---
title: Software Architectural Styles & Folder Blueprints
category: architecture
tags:
  [
    architecture,
    project-structure,
    layered,
    hexagonal,
    clean-architecture,
    modular-monolith,
    vertical-slice,
    pipeline,
    microkernel,
    service-based,
    space-based,
    event-driven,
    microservices,
  ]
summary: Canonical global catalog of 10 Software Architectural Styles across Monolithic and Distributed topologies (Richards & Ford, Fowler, Cockburn, Martin, Bogard, Software Architecture Guild) with readable folder blueprints and YAGNI stop-rules.
isCore: false
patterns:
  - patternName: Layered Architecture (N-Tier)
    classification: Architectural Style
    problemSignals:
      [
        simple crud application,
        small internal admin tool,
        straightforward data-centric service,
        familiar horizontal layers,
      ]
    whenToUse: Organize simple single-domain CRUD or data-centric services into horizontal technical layers (presentation to business service to persistence) with strict top-down calls.
    stopRule: Migrate to Modular Monolith or Vertical Slice once multiple business domains bloat services and models folders past 25 to 30 files, or adopt Hexagonal when domain rules must stay independent of database schemas.
  - patternName: Hexagonal Architecture (Ports & Adapters)
    classification: Architectural Style
    problemSignals:
      [
        multiple delivery channels cli http mcp,
        swappable external integrations db sdk fs,
        isolating pure domain from infrastructure,
        single-domain service or cli tool,
      ]
    whenToUse: Place pure domain logic and boundary Ports at the center, connecting Driving Adapters (HTTP, CLI, MCP, queue consumers) and Driven Adapters (DB, filesystem, third-party APIs) on the outside (Alistair Cockburn).
    stopRule: Do not create Ports and Adapters for pure in-memory collaborators that never cross an I/O, framework, or process boundary.
  - patternName: Clean / Onion Architecture
    classification: Architectural Style
    problemSignals:
      [
        rich domain model with complex business rules,
        multi-step application use cases,
        long-lived core policy independent of frameworks and ui,
      ]
    whenToUse: Separate concentric rings (Entities to Application Use Cases to Interface Adapters to Frameworks and Drivers) so every source dependency points strictly inward toward Entities (Robert C. Martin / Jeffrey Palermo).
    stopRule: Avoid 4-ring ceremony and repetitive DTO mapping across every ring on simple CRUD endpoints with no real domain invariants.
  - patternName: Modular Monolith (Package by Feature)
    classification: Architectural Style
    problemSignals:
      [
        project structure hard to read as features grow,
        jumping across many technical folders for one feature,
        multi-domain application,
        monolith first before microservices,
      ]
    whenToUse: Partition the top-level codebase by business domain or bounded context inside a single deployable unit, enforcing explicit public module APIs and isolated data ownership per module (Martin Fowler / Simon Brown / Screaming Architecture).
    stopRule: Do not split a small single-domain utility under 15 files into premature modules, and do not jump to distributed Microservices until independent scaling or team autonomy genuinely requires network boundaries.
  - patternName: Vertical Slice Architecture
    classification: Architectural Style
    problemSignals:
      [
        changing one feature touches many horizontal layers,
        bloated shared service classes,
        read queries forced through heavy domain repositories,
        feature-focused product velocity,
      ]
    whenToUse: Organize code around distinct business requests or features so each slice owns its validation, handler, and data access end-to-end and chooses only the complexity that slice needs (Jimmy Bogard, often paired with CQRS).
    stopRule: Extract shared core invariants into a small domain kernel once two or more write slices start duplicating critical business rules.
  - patternName: Event-Driven / Microservices Architecture
    classification: Architectural Style
    problemSignals:
      [
        independent team deployment lifecycles,
        asymmetric scaling across workloads,
        asynchronous decoupled workflows across bounded contexts,
        polyglot runtime requirements,
      ]
    whenToUse: Split proven bounded contexts into independently deployable services communicating via explicit contracts or asynchronous domain events only when organizational scale, fault isolation, or workload scaling demands it (Richards & Ford / Sam Newman).
    stopRule: Never start a greenfield product as distributed Microservices while domain boundaries are still evolving—start as a Modular Monolith first to avoid distributed-monolith slop.
  - patternName: Pipeline Architecture (Pipes & Filters)
    classification: Architectural Style
    problemSignals:
      [
        sequential data transformation stages compiler linter ast etl pipeline,
        pipes and filters monolithic processing chain,
        composable independent transformation steps passing immutable payloads,
      ]
    whenToUse: Decompose one-way data or compilation workflows (compilers, AST linters, ETL/ELT ingestion, media/log processors) into independent, stateless Filters (Producer, Transformer, Tester, Consumer) connected by unidirectional Pipes passing immutable payloads.
    stopRule: Never force interactive multi-actor request/response CRUD applications or stateful UI workflows into a linear Pipes & Filters chain.
  - patternName: Microkernel Architecture (Plugin / Extension-Point Monolith)
    classification: Architectural Style
    problemSignals:
      [
        core host with extensible plugin modules and extension points microkernel,
        multi-tenant custom rules or third-party extensions without modifying core,
        ide linter cli or rule engine plugin architecture,
      ]
    whenToUse: Isolate a minimal, stable Core System (lifecycle, registry, routing, shared policy) from volatile feature or tenant variations delivered as Plug-in Modules behind explicit, versioned extension-point contracts (Richards & Ford / Software Architecture Guild).
    stopRule: Never allow plug-ins to import sibling plug-ins directly or mutate hidden core internals outside declared extension contracts.
  - patternName: Service-Based Architecture (Coarse-Grained Domain Services)
    classification: Architectural Style
    problemSignals:
      [
        pragmatic distributed middle ground between monolith and fine-grained microservices,
        coarse-grained 4 to 12 domain services avoiding 100-service devops tax,
        independent deployment per major business area without nano-service sprawl,
      ]
    whenToUse: Partition a growing system into a small number (`4–12`) of coarse-grained, separately deployed domain services (`Catalog`, `Ordering`, `Billing`) with partitioned database schemas or controlled table ownership—gaining deployment isolation and resilience without full Microservices operational overhead.
    stopRule: Never shatter a healthy 5-service Service-Based architecture into dozens of single-table nano-services unless independent scaling or team autonomy truly requires per-aggregate deployment.
  - patternName: Event-Driven Topologies (Broker vs Mediator) & Space-Based Architecture
    classification: Architectural Style
    problemSignals:
      [
        event-driven broker vs mediator topology choreography vs central event coordinator,
        space-based architecture in-memory data grid removing database write bottleneck,
        extreme elastic flash-sale ticketing write spikes overwhelming relational database,
      ]
    whenToUse: Choose **Broker Topology** for high-throughput, loosely coupled asynchronous event streams without central workflow state, **Mediator Topology** when multi-step event ordering, error recovery, and coordination require a central mediator, and **Space-Based Architecture** (replicated in-memory data grids + async persistence pumps) strictly when extreme elastic write spikes saturate relational databases.
    stopRule: Never introduce Space-Based in-memory data grids and eventual write-behind pumps when standard PostgreSQL, connection pooling, Redis caching, and read replicas already satisfy peak write TPS.
---

# Software Architectural Styles & Readable Folder Blueprints

Grounded in canonical software architecture standards (_Fundamentals of Software Architecture_ by Richards & Ford, _Clean Architecture_ by Robert C. Martin, _Hexagonal Architecture_ by Alistair Cockburn, _MonolithFirst / PoEAA_ by Martin Fowler, and _Vertical Slice Architecture_ by Jimmy Bogard).

## 1. Style Comparison Matrix

| Architectural Style              | Partitioning Axis      | Best For                                                           | Canonical Reference               |
| :------------------------------- | :--------------------- | :----------------------------------------------------------------- | :-------------------------------- |
| **Layered (N-Tier)**             | Technical              | Simple single-domain CRUD / admin apps                             | Richards & Ford, Fowler           |
| **Hexagonal (Ports & Adapters)** | Technical (Inward)     | CLIs, libraries, single-domain services with multiple I/O channels | Alistair Cockburn                 |
| **Clean / Onion**                | Technical (Concentric) | Domain-heavy systems with rich multi-step Use Cases                | Robert C. Martin, Jeffrey Palermo |
| **Modular Monolith**             | Domain (Screaming)     | Growing multi-feature apps before Microservices                    | Martin Fowler, Simon Brown, DDD   |
| **Vertical Slice**               | Feature / Request      | High-velocity APIs where read and write complexity diverge         | Jimmy Bogard (+ CQRS)             |
| **Event-Driven / Microservices** | Distributed Domain     | Multi-team orgs with independent deploy & scaling needs            | Richards & Ford, Sam Newman       |
| **Pipeline (Pipes & Filters)**   | Monolithic Stages      | Compilers, AST linters, ETL/ELT, and stream processing chains      | Richards & Ford, POSA             |
| **Microkernel (Plugin)**         | Core + Extensions      | IDEs, CLIs, rule engines, and multi-tenant customizable platforms  | Richards & Ford                   |
| **Service-Based**                | Coarse Distributed     | 4–12 domain services balancing deployability and low Ops overhead  | Richards & Ford                   |
| **Space-Based**                  | Elastic In-Memory Grid | Extreme elastic write spikes where a central DB is the bottleneck  | Richards & Ford                   |

- **Presentation & Delivery Edge Patterns (`MVC`, `MVT`, `MVP`, `MVVM`, `Action-Domain-Responder`):** Operate _inside_ the outer Presentation Layer or Driving Adapter boundary of these macro system styles—fetch `mvc-and-presentation-patterns` (`xim read mvc`) for thin-controller, reactive ViewModel, and Fat-MVC refactoring guidance.

## 2. Three Readable Folder Blueprints

### Blueprint A: Small Single-Domain Service, CLI, or Library (< 30 files) — Hexagonal by Layer

```text
src/
├── domain/        # Pure entities, value objects, and Ports (interfaces)
├── adapters/      # Driven I/O implementations (DB, FS, Git, external SDKs)
├── http/ (or cli) # Driving entry points (routes, CLI commands, MCP tools)
└── index.ts       # Composition Root (wires dependencies once)
```

### Blueprint B: Medium–Large Multi-Domain App (30–300+ files) — Modular Monolith (Screaming Architecture)

```text
src/
├── modules/
│   ├── billing/
│   │   ├── domain/          # Billing rules & ports (private to billing)
│   │   ├── adapters/        # Payment provider & repo (private to billing)
│   │   ├── use-cases/       # charge-invoice.ts, refund-payment.ts
│   │   └── index.ts         # Public module API (ONLY file other modules may import)
│   └── orders/
│       ├── domain/
│       ├── adapters/
│       ├── use-cases/
│       └── index.ts
├── shared-kernel/           # Truly universal primitives only (Result, Clock, Money)
└── app.ts                   # Composition Root
```

### Blueprint C: High-Velocity Product API — Vertical Slice Architecture

```text
src/
├── features/
│   ├── orders/
│   │   ├── place-order.slice.ts     # Write slice: validation + domain rule + persistence
│   │   └── list-orders.slice.ts     # Read slice: direct fast query projection
│   └── catalog/
│       └── search-products.slice.ts
├── domain/                          # Shared core invariants (only when reused by 2+ write slices)
└── app.ts
```

## 3. Specialized Monolithic & Distributed Topologies

### Pipeline Architecture (Pipes & Filters)

Chain stateless, single-purpose **Filters** (`Producer -> Transformer -> Tester -> Consumer`) connected by unidirectional **Pipes** so each stage can be tested, reordered, or composed independently without shared mutable state.

### Microkernel Architecture (Plugin / Extension-Point Monolith)

Keep the **Core System** small and stable (host lifecycle, registry, error isolation) while encapsulating volatile rules, integrations, or tenant customizations inside **Plug-in Modules** that depend strictly inward on versioned extension interfaces.

### Service-Based Architecture (Coarse-Grained Domain Services)

Use `4–12` coarse-grained, independently deployable domain services with explicit schema ownership boundaries when a Modular Monolith hits deployment or fault-isolation limits, without paying the distributed-transaction and observability tax of fine-grained Microservices.

### Event-Driven Topologies (Broker vs Mediator) & Space-Based Architecture

- **Broker Topology:** Services broadcast domain events to a lightweight broker and react independently—maximum decoupling and throughput, lower central workflow visibility.
- **Mediator Topology:** A central event mediator coordinates multi-step event sequences, retries, and error handling across event processors when ordering and failure recovery matter.
- **Space-Based Architecture:** Processing Units run against a replicated in-memory data grid while asynchronous data pumps flush updates to durable storage—reserve strictly for extreme elastic concurrency spikes where a central relational database cannot absorb peak write throughput.
