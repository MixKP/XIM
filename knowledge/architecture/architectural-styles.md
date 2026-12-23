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
    microservices,
  ]
summary: Canonical global catalog of 6 Software Architectural Styles (Richards & Ford, Fowler, Cockburn, Martin, Bogard) with readable folder blueprints and YAGNI stop-rules.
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
