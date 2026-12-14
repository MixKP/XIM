---
title: Pragmatic Clean Code Architecture
category: architecture
tags: [clean-code, architecture, boundaries, solid, testing]
summary: Lightweight 3-layer Clean Architecture boundaries that stay testable without enterprise boilerplate.
isCore: true
---

# Pragmatic Clean Code Architecture

Keep the dependency graph shallow and strictly directional so changes stay localized.

## Three Lightweight Layers

1. **`domain/` (Pure Core):**
   - Domain entities, value types, and boundary ports (interfaces).
   - Zero imports from `node:fs`, HTTP clients, CLI parsers, or MCP/web frameworks.
2. **`adapters/` (Infrastructure & Strategies):**
   - Concrete implementations of domain ports (filesystem repositories, JSON config loaders, client installer strategies).
   - Translates external data formats into validated domain types at the edge.
3. **`mcp/` & `cli/` (Delivery Layers):**
   - Thin entry points that parse inputs, invoke domain ports, and format outputs.
   - Multiple delivery channels (such as CLI and MCP) share the exact same domain and adapters with zero duplicated logic.
4. **`bin.ts` / `index.ts` (Composition Root):**
   - The single place that instantiates concrete adapters and injects them into delivery handlers.

## Pragmatic Rules

- **Single Domain Model:** Avoid mapping the same record across 4 identical DTO classes (`FileDto -> DomainEntity -> ServiceDto -> ResponseDto`). Validate at the edge, carry the domain model through, and format once at output.
- **Test Behavior, Not Wiring:** Write fast tests against real temp directories or in-memory fakes for domain/adapter contracts.
