---
title: Pragmatic Clean Code Architecture & Project Structure
category: architecture
tags: [clean-code, architecture, project-structure, boundaries, solid, testing, enterprise-patterns]
summary: Macro-architecture decision router (folder readability, dependency direction, Package by Layer vs Feature) plus non-GoF tactical patterns (Repository, Registry, Composition Root).
isCore: true
patterns:
  - patternName: Repository
    classification: Architectural (Non-GoF)
    problemSignals:
      [
        direct fs calls in business logic,
        database query in domain service,
        hard to unit test persistence,
        storage swap,
      ]
    whenToUse: Mediate between domain and data-mapping layers using a collection-like domain interface so persistence details stay isolated from core logic (DDD / PoEAA).
    stopRule: Do not wrap pure in-memory calculations in a Repository, and do not conflate Repository with GoF Adapter.
  - patternName: Registry
    classification: Architectural (Non-GoF)
    problemSignals:
      [lookup by mode, dynamic dispatch by key, plugin registration, map key to strategy or command]
    whenToUse: Pair with GoF Strategy or Command handlers to resolve an implementation by key in O(1) without modifying a central switch statement (PoEAA).
    stopRule: Skip a Registry if there are only 2 fixed branches that will never be extended.
  - patternName: Composition Root (Pure DI)
    classification: Architectural (Non-GoF)
    problemSignals:
      [
        global singleton replacement,
        hidden dependency,
        hard to mock constructor,
        di framework bloat,
        wiring dependencies,
      ]
    whenToUse: Instantiate and wire all concrete adapters, repositories, and handlers once at the application entry point using plain constructor injection.
    stopRule: Do not install a heavy DI container framework unless the application genuinely needs runtime reflection or scoped request graphs.
---

# Pragmatic Clean Code Architecture & Project Structure

Design operates at three distinct scales—never use a Micro pattern to solve a Macro structure problem:

1. **Macro (Software Architecture):** Folder topology, module boundaries, and dependency direction (`architectural-styles`).
2. **Micro (22 GoF Design Patterns):** Class and object collaboration inside a module (`design-pattern-selector`).
3. **Line (Clean Code & Naming):** File naming, identifier clarity, and anti-slop guardrails (`naming-conventions`, `anti-slop-guardrails`).

## 1. Folder Partitioning (Solving "Hard-to-Read Project Structure")

- **Package by Layer (Technical-First):** Group top-level folders by technical role (`domain/`, `adapters/`, `cli/`, `mcp/`).
  - _Best for:_ Libraries, CLIs, and single-domain services under ~25–30 files.
- **Package by Feature / Component (Domain-First / Screaming Architecture):** Group top-level folders by business capability (`modules/orders/`, `modules/billing/`, or `features/place-order/`).
  - _Best for:_ Multi-feature applications where opening the repository should immediately reveal **what the system does**, not just which design patterns it uses.
- Fetch **`architectural-styles`** via `xim_get_knowledge` for the 10 canonical styles (_Layered, Hexagonal, Clean/Onion, Modular Monolith, Vertical Slice, Pipeline, Microkernel, Service-Based, Space-Based, Event-Driven/Microservices_) and copy-ready folder blueprints, plus **`domain-driven-design-and-boundaries`** (`ddd`) and **`architecture-governance-c4-and-fitness`** (`c4`, `arch-guild`).

## 2. Four Universal Project Readability Rules

1. **Inward Dependency Direction:** Domain policy never imports from `node:fs`, HTTP/web frameworks, CLI parsers, or database drivers. Dependencies point inward toward stable business rules.
2. **Explicit Module Public API:** In multi-module codebases, sibling modules may import **only** from another module's public entry (`index.ts`), never from its internal `adapters/` or private files.
3. **Shallow Directory Depth:** Keep folder nesting shallow (typically <= 3–4 levels from `src/`). Ban generic junk folders (`utils/`, `helpers/`, `common/`, `misc/`).
4. **Proportional Ceremony:** Do not force identical 5-layer boilerplate or 4 redundant DTO mappers onto simple read queries. Validate at the edge, carry the domain model through, and format once at output.
5. **5-Zone Intra-File Organization:** Inside every source file, separate **Imports -> Types/Interfaces -> Module-Level `UPPER_SNAKE_CASE` Constants/Schemas/Regexes -> Pure Helpers -> Exported Class/Functions**. Hoist static arrays, lookup tables, schemas, and regexes out of function bodies so runtime logic stays uncluttered and zero allocations are wasted inside loops.

## 3. Separate GoF vs Architectural Patterns

Keep classic GoF Design Patterns (`creational-patterns`, `structural-patterns`, `behavioral-patterns`) distinct from Architectural Styles (`architectural-styles`) and Tactical Enterprise Patterns (`Repository`, `Registry`, `Composition Root`) so every developer and AI agent shares globally accurate terminology.
