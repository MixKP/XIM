---
title: OOP, GRASP, Functional & Boundary Programming Principles
category: principle
tags: [principles, solid, grasp, oop, functional, cqs, law-of-demeter, tell-dont-ask, immutability]
summary: Canonical catalog of SOLID (5), GRASP (9), and Object/Functional/Boundary Safety Principles (10) with anti-slop stop-rules.
isCore: false
patterns:
  - patternName: Parse, Don't Validate
    classification: Programming Principle
    problemSignals:
      [
        repeated defensive null and type validation checks scattered across inner functions,
        untrusted unknown json or cli input,
        primitive obsession,
      ]
    whenToUse: Parse and narrow untrusted inputs once at the system boundary into strong domain types or validated schemas so inner domain functions rely on types without repeating defensive checks (Alexis King).
    stopRule: Keep boundary parsing concise and avoid wrapping trivial internal helper arguments in redundant wrapper classes.
  - patternName: Functional Core, Imperative Shell
    classification: Programming Principle
    problemSignals:
      [
        business logic mixed with side effects and mutation,
        hard to unit test time random or io inside calculations,
        shared mutable state bugs,
      ]
    whenToUse: Keep core business decisions as pure deterministic functions over immutable readonly data, pushing I/O, clocks, and state mutations to a thin outer shell (Gary Bernhardt).
    stopRule: Do not force pure functional ceremony onto trivial glue code that only orchestrates I/O calls with zero branching logic.
  - patternName: Tell, Don't Ask & Information Expert
    classification: Programming Principle
    problemSignals:
      [
        anemic data class with external getters and setters everywhere,
        feature envy pulling fields out to compute decisions externally,
        train wreck getter chains,
      ]
    whenToUse: Assign behavior to the type that owns the required state (GRASP Information Expert) and tell objects to perform domain actions instead of pulling getters out to mutate them externally.
    stopRule: For simple read projections or cross-aggregate queries, plain immutable data structures and pure functions are cleaner than forcing OOP methods onto every record.
  - patternName: Composition over Inheritance
    classification: Programming Principle
    problemSignals:
      [
        deep extends inheritance hierarchy,
        fragile base class breaking subclasses,
        overriding base methods with no-op or throws,
      ]
    whenToUse: Assemble flexible behavior by injecting focused collaborators (Strategy, Adapter, Decorator) rather than inheriting across deep class hierarchies (Gang of Four).
    stopRule: Keep single-level inheritance only when a genuine IS-A relationship and shared invariant exist without violating Liskov Substitution.
---

# OOP, GRASP, Functional & Boundary Principles (24 Canonical Principles)

## 1. SOLID Principles (5 — Robert C. Martin, Barbara Liskov, Bertrand Meyer)

1. **SRP (Single Responsibility Principle):** A module or class should have one primary actor / one reason to change (aligns with High Cohesion).
2. **OCP (Open/Closed Principle):** Open for extension via composition or polymorphism, closed for modification once an axis of variation is proven (balance with YAGNI).
3. **LSP (Liskov Substitution Principle):** Any implementation/subtype must honor the base contract's preconditions, postconditions, and invariants without throwing surprise `NotImplemented` errors.
4. **ISP (Interface Segregation Principle):** Prefer small, client-focused interfaces over bloated "fat" interfaces that force implementers to stub unused methods.
5. **DIP (Dependency Inversion Principle):** High-level domain policy depends on stable abstractions (Ports), not low-level I/O implementations.

## 2. GRASP Principles (9 — Craig Larman)

1. **High Cohesion:** Keep strongly related responsibilities together so each module stays focused and understandable.
2. **Low Coupling:** Minimize inter-module dependencies so changes do not ripple across the codebase.
3. **Information Expert:** Place a responsibility on the class/module that owns the information needed to fulfill it.
4. **Creator:** Let `A` instantiate `B` when `A` aggregates, contains, closely uses, or holds the initialization data for `B`.
5. **Controller:** Assign system-event handling to a dedicated non-UI coordinator (route handler, CLI command, MCP tool) rather than embedding logic in presentation code.
6. **Polymorphism:** Replace explicit type-code `if-else`/`switch` branches with polymorphic implementations sharing a common interface.
7. **Pure Fabrication:** Introduce a non-domain technical class (such as a Repository or Gateway) solely to preserve domain High Cohesion and Low Coupling.
8. **Indirection:** Insert an intermediate abstraction/mediator between two components to decouple them directly.
9. **Protected Variations:** Identify points of likely instability or external change and wrap them behind a stable interface.

## 3. Object, Functional & Boundary Safety Principles (10)

1. **Composition over Inheritance (GoF):** Favor object composition and dependency injection over deep `extends` chains.
2. **Encapsulate What Varies & Program to an Interface (GoF):** Isolate changing parts behind stable contracts rather than concrete implementations.
3. **Tell, Don't Ask (Pragmatic Programmer):** Tell objects what domain action to perform instead of querying getters to make decisions and mutate them from outside.
4. **Law of Demeter / Principle of Least Knowledge (Ian Holland):** Talk only to immediate collaborators (self, parameters, direct fields, locally created objects)—never chain `a.getB().getC().doX()`.
5. **Hollywood Principle (Inversion of Control):** _"Don't call us, we'll call you"_—high-level orchestration invokes registered handlers/plugins rather than plugins driving the framework.
6. **CQS (Command-Query Separation — Bertrand Meyer):** Every method is either a **Query** (returns data with zero observable side effects) or a **Command** (mutates state)—never stealthily both.
7. **Immutability & Functional Core, Imperative Shell:** Prefer `readonly` structures and pure deterministic logic at the core; keep I/O and mutable state at the edges.
8. **Fail-Fast Principle (Jim Shore):** Surface invalid inputs or illegal state immediately at the point of failure instead of propagating silent `null`/fallback corruption.
9. **Parse, Don't Validate (Alexis King):** Parse untrusted external input once at the edge into narrow domain types so downstream code cannot represent invalid states.
10. **Idempotency:** Design repeatable setup commands, installers, and mutations so running them multiple times produces the same safe result without duplicating entries or corrupting state.
