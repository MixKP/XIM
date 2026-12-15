---
title: GoF Structural Design Patterns (Refactoring.Guru)
category: design-pattern
tags: [design-patterns, gof, structural, refactoring-guru]
summary: Canonical catalog of all 7 GoF Structural Design Patterns with Refactoring.Guru intent and anti-slop YAGNI stop-rules.
isCore: false
patterns:
  - patternName: Adapter
    classification: GoF Structural
    problemSignals:
      [
        incompatible third-party sdk interface,
        wrapping legacy module behind domain port,
        translating external interface contract,
      ]
    whenToUse: Allow objects with incompatible interfaces to collaborate by wrapping an adaptee and translating calls into the interface expected by the client.
    stopRule: Do not conflate Adapter with DDD Repository, and never write a pass-through Adapter when the target already matches your contract.
  - patternName: Bridge
    classification: GoF Structural
    problemSignals:
      [
        cartesian explosion of subclasses across two dimensions,
        decoupling abstraction from platform implementation,
      ]
    whenToUse: Split a large class or closely related set of classes into two separate hierarchies—abstraction and implementation—that can evolve independently via composition.
    stopRule: Skip Bridge when variation exists along only one axis; use Strategy or a single interface instead.
  - patternName: Composite
    classification: GoF Structural
    problemSignals:
      [
        recursive tree hierarchy,
        uniform treatment of leaves and containers,
        nested rule or file or ui trees,
      ]
    whenToUse: Compose objects into tree structures and work with individual elements and nested containers uniformly through a shared component interface.
    stopRule: Do not force Composite onto flat collections or trees where leaves and containers share almost no common operations.
  - patternName: Decorator
    classification: GoF Structural
    problemSignals:
      [
        adding cross-cutting retry caching logging or metrics,
        combining optional behaviors without subclass explosion,
        extending object dynamically,
      ]
    whenToUse: Attach new behaviors to objects dynamically by wrapping them in decorator objects that implement the same interface.
    stopRule: Avoid deeply nested Decorator chains when simple function composition or an explicit middleware array is clearer to debug.
  - patternName: Facade
    classification: GoF Structural
    problemSignals:
      [
        callers orchestrating many low-level subsystem classes,
        leaking complex third-party library details across codebase,
        simplified subsystem entry point,
      ]
    whenToUse: Provide a simplified, unified interface to a complex library, framework, or subsystem so callers stay decoupled from internal wiring.
    stopRule: Never let a Facade grow into a God Object that owns business rules instead of delegating to focused subsystem classes.
  - patternName: Flyweight
    classification: GoF Structural
    problemSignals:
      [
        millions of fine-grained objects exhausting ram,
        repeated identical immutable metadata across instances,
      ]
    whenToUse: Fit more objects into available RAM by sharing common immutable intrinsic state across many objects instead of duplicating it in each instance.
    stopRule: Never apply Flyweight prematurely without measured memory pressure; splitting intrinsic and extrinsic state adds complexity.
  - patternName: Proxy
    classification: GoF Structural
    problemSignals:
      [
        lazy initialization of heavyweight service,
        access control guard before invocation,
        transparent caching or rate-limiting surrogate,
      ]
    whenToUse: Provide a substitute or placeholder controlling access to another object so you can add lazy init, access control, caching, or logging before or after forwarding.
    stopRule: Do not write a Proxy that merely forwards calls without adding lifecycle, access, or caching control.
---

# GoF Structural Design Patterns

Aligned with [Refactoring.Guru — Structural Patterns](https://refactoring.guru/design-patterns/structural-patterns). Structural patterns explain how to assemble objects and classes into larger structures while keeping them flexible and efficient.

## Canonical Reference (7 Patterns)

1. **Adapter:** Translates one interface into another expected by clients so incompatible objects can collaborate.
2. **Bridge:** Separates abstraction and implementation into independent hierarchies connected by composition.
3. **Composite:** Treats individual leaf objects and nested tree containers uniformly through one interface.
4. **Decorator:** Wraps an object sharing the same interface to stack optional behaviors dynamically (logging, caching, retries).
5. **Facade:** Exposes a clean, simplified interface in front of a complex subsystem or library.
6. **Flyweight:** Shares immutable intrinsic state across huge object counts to reduce memory usage.
7. **Proxy:** Controls access to a real service via a same-interface surrogate (lazy loading, auth guard, rate-limiting).
