---
title: Design Pattern Selector (Canonical Refactoring.Guru + Anti-Slop)
category: design-pattern
tags: [design-patterns, gof, refactoring-guru, anti-slop, architecture, refactoring]
summary: Canonical decision router aligning xim with Refactoring.Guru's 22 GoF patterns (Creational, Structural, Behavioral) separated from Architectural patterns.
isCore: true
---

# Design Pattern Selector (Canonical Global Standard)

`xim` aligns strictly with the globally accepted **22 Gang of Four (GoF) Design Patterns** taxonomy from [Refactoring.Guru](https://refactoring.guru/design-patterns/catalog) and keeps **Architectural / Enterprise Patterns** clearly separated so every engineer and AI agent shares the exact same vocabulary.

## 1. Global Taxonomy (Load Only the Category You Need)

| Family                      | Scope                                                                                                                                                    | Playbook Slug             |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| **GoF Creational (5)**      | Flexible object creation (_Factory Method, Abstract Factory, Builder, Prototype, Singleton_)                                                             | `creational-patterns`     |
| **GoF Structural (7)**      | Composing objects/classes (_Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy_)                                                            | `structural-patterns`     |
| **GoF Behavioral (10)**     | Algorithms & object collaboration (_Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor_) | `behavioral-patterns`     |
| **Architectural (Non-GoF)** | Boundaries & wiring (_Repository, Registry, Composition Root / Pure DI_)                                                                                 | `clean-code-architecture` |

## 2. Canonical Disambiguation Rules (Prevent Terminology Drift)

- **Adapter (GoF Structural) vs Repository (DDD / PoEAA) vs Facade (GoF Structural):**
  - **Adapter** translates an _incompatible interface_ into one the client expects.
  - **Repository** abstracts _domain persistence_ behind a collection-like interface.
  - **Facade** provides a _simplified entry point_ over a complex multi-class subsystem.
- **Factory Method (GoF Creational) vs Simple Factory vs Builder (GoF Creational):**
  - **Factory Method** uses a creator interface/base class so _subclasses_ decide which concrete product to create.
  - **Simple Factory** is just a helper function/method encapsulating `new` logic (not a GoF pattern).
  - **Builder** constructs a complex object _step by step_ to eliminate telescoping constructors.
- **Strategy (GoF Behavioral) vs State (GoF Behavioral) vs Command (GoF Behavioral):**
  - **Strategy** lets the caller _swap interchangeable algorithms_ for the same task.
  - **State** lets an object _transition its own behavior_ as its internal lifecycle state changes.
  - **Command** packages a _request as an object_ decoupling invoker from receiver (supporting queues, logs, undo).
- **Decorator (GoF Structural) vs Proxy (GoF Structural):**
  - **Decorator** _adds responsibilities/behaviors_ dynamically (retry, logging, formatting).
  - **Proxy** _controls access or lifecycle_ of the real service (lazy init, permissions, caching).

## 3. Anti-Slop Selection Workflow

1. Call `xim_recommend_pattern` with the concrete problem or code smell.
2. Check the returned **Classification** (`GoF Creational` / `GoF Structural` / `GoF Behavioral` / `Architectural`) and fetch its source playbook if deeper context is needed.
3. Always obey the **YAGNI Stop-Rule**: use patterns to eliminate real duplication or boundary coupling—never to inflate file count.
