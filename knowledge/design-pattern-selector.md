---
title: Design Pattern Selector (Anti-Slop Edition)
category: design-pattern
tags: [design-patterns, anti-slop, architecture, refactoring]
summary: Decision guide mapping code smells and axes of change to the right Design Pattern—with explicit YAGNI stop-rules.
isCore: true
patterns:
  - patternName: Repository / Adapter
    problemSignals:
      [
        direct fs calls,
        database query in business logic,
        external api coupling,
        hard to unit test io,
        storage swap,
      ]
    whenToUse: Isolate I/O boundaries (filesystem, database, HTTP, third-party SDKs) behind a small domain interface so core logic stays pure and testable.
    stopRule: Do not create an interface for pure in-memory helpers or logic that never crosses an I/O or external boundary.
  - patternName: Strategy
    problemSignals:
      [
        growing if else,
        switch statement by type,
        multiple providers,
        multiple targets,
        swappable algorithm,
        export formats,
      ]
    whenToUse: Replace branching conditionals when 2 or more genuinely distinct behaviors share the same contract and new variants will be added over time.
    stopRule: If variants only differ by data (such as file paths or URLs), use a single data-driven class fed by config instead of copy-pasted Strategy subclasses.
  - patternName: Registry
    problemSignals:
      [
        lookup by mode,
        dynamic dispatch,
        plugin registration,
        map key to handler,
        open closed dispatch,
      ]
    whenToUse: Pair with Strategy or Command handlers to resolve an implementation by key in O(1) without modifying a central switch statement.
    stopRule: Skip a Registry if there are only 2 fixed branches that will never be extended.
  - patternName: Command / Handler
    problemSignals:
      [mcp tool handler, cli subcommand, monolithic router, discrete operation, action dispatch]
    whenToUse: Encapsulate each discrete user action, CLI subcommand, or MCP tool in its own focused class/module with explicit input validation and execute method.
    stopRule: Avoid Command objects for trivial 3-line internal callbacks.
  - patternName: Composition Root (Pure DI)
    problemSignals:
      [
        global singleton,
        hidden dependency,
        hard to mock constructor,
        di framework bloat,
        wiring dependencies,
      ]
    whenToUse: Wire all concrete adapters, repositories, and handlers once at the application entry point using plain constructor injection.
    stopRule: Do not install a heavy DI container framework unless the application genuinely needs runtime reflection or scoped request graphs.
  - patternName: Factory Method
    problemSignals:
      [
        complex object creation,
        invariant validation,
        default config assembly,
        multi-step construction,
      ]
    whenToUse: Centralize non-trivial object assembly when defaults, normalization, or invariants must be guaranteed before use.
    stopRule: Never write a Factory that simply calls `new Thing(a, b)` with no added logic.
---

# Design Pattern Selector (Anti-Slop Edition)

Use Design Patterns to **remove duplication and isolate real axes of change**—never to inflate file counts.

## Selection Workflow

1. Identify the concrete **axis of change** (storage boundary, swappable behavior, discrete command/tool, or complex construction).
2. Pick the smallest pattern that eliminates the smell.
3. Check the **Stop-Rule** before writing code:
   - Behavior differs -> **Strategy**
   - Only data/paths differ -> **Configuration**, not subclasses
   - Crosses I/O or third-party SDK -> **Repository / Adapter**
   - Discrete CLI/MCP operation -> **Command / Handler**
   - Wiring dependencies -> **Composition Root** with plain constructor injection
