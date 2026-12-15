---
title: Pragmatic Clean Code Architecture
category: architecture
tags: [clean-code, architecture, boundaries, solid, testing, enterprise-patterns]
summary: Lightweight 3-layer Clean Architecture boundaries plus non-GoF Architectural Patterns (Repository, Registry, Composition Root).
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

# Pragmatic Clean Code Architecture

Keep the dependency graph shallow and strictly directional so changes stay localized.

## Three Lightweight Layers

1. **`domain/` (Pure Core):**
   - Domain entities, value types, and boundary ports (interfaces).
   - Zero imports from `node:fs`, HTTP clients, CLI parsers, or MCP/web frameworks.
2. **`adapters/` (Infrastructure, Repositories & Strategies):**
   - Concrete implementations of domain ports (filesystem repositories, JSON config loaders, client installer strategies, git gateways).
   - Translates external data formats into validated domain types at the edge.
3. **`mcp/` & `cli/` (Delivery Layers):**
   - Thin entry points that parse inputs, invoke domain ports, and format outputs.
   - Multiple delivery channels (such as CLI and MCP) share the exact same domain and adapters with zero duplicated logic.
4. **`bin.ts` / `index.ts` (Composition Root):**
   - The single place that instantiates concrete adapters and injects them into delivery handlers.

## Pragmatic Rules

- **Separate GoF vs Architectural Patterns:** Keep classic GoF Design Patterns (`creational-patterns`, `structural-patterns`, `behavioral-patterns`) distinct from Enterprise/Architectural patterns (`Repository`, `Registry`, `Composition Root`) so terminology stays globally accurate.
- **Single Domain Model:** Avoid mapping the same record across 4 identical DTO classes (`FileDto -> DomainEntity -> ServiceDto -> ResponseDto`). Validate at the edge, carry the domain model through, and format once at output.
- **Test Behavior, Not Wiring:** Write fast tests against real temp directories or in-memory fakes for domain/adapter contracts.
