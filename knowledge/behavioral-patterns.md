---
title: GoF Behavioral Design Patterns (Refactoring.Guru)
category: design-pattern
tags: [design-patterns, gof, behavioral, refactoring-guru]
summary: Canonical catalog of all 10 GoF Behavioral Design Patterns with Refactoring.Guru intent and anti-slop YAGNI stop-rules.
isCore: false
patterns:
  - patternName: Chain of Responsibility
    classification: GoF Behavioral
    problemSignals:
      [
        sequential validation or middleware pipeline,
        ordered fallback handlers,
        decoupling sender from multiple sequential processors,
      ]
    whenToUse: Pass requests along a chain of handlers where each handler decides either to process the request or forward it to the next handler.
    stopRule: Use a plain ordered array of functions if handlers never short-circuit or dynamically rewire the chain.
  - patternName: Command
    classification: GoF Behavioral
    problemSignals:
      [
        cli subcommand or mcp tool dispatch,
        queuing or scheduling operations,
        undoable or auditable actions,
        decoupling invoker from receiver,
      ]
    whenToUse: Turn a request into a stand-alone object containing all request details, decoupling the invoker from the receiver and enabling parameterization, queuing, logging, or undo.
    stopRule: Avoid wrapping trivial 3-line local callbacks in Command classes when plain functions suffice.
  - patternName: Iterator
    classification: GoF Behavioral
    problemSignals:
      [
        traversing paginated or streaming data sources,
        hiding complex tree or graph traversal mechanics,
      ]
    whenToUse: Traverse elements of a collection sequentially without exposing its underlying representation such as a tree, graph, or paginated API.
    stopRule: Prefer native TypeScript iterables and async generators over custom hasNext and next iterator classes.
  - patternName: Mediator
    classification: GoF Behavioral
    problemSignals:
      [
        many-to-many spaghetti references between peer components,
        tightly coupled workflow modules mutating each other directly,
      ]
    whenToUse: Reduce chaotic dependencies between peer objects by restricting direct calls and coordinating collaboration through a central mediator.
    stopRule: Prevent the Mediator from becoming a God Object; use direct composition when interactions are simple 1-to-1 calls.
  - patternName: Memento
    classification: GoF Behavioral
    problemSignals:
      [state snapshots for rollback or undo, transactional checkpoint before risky mutation]
    whenToUse: Save and restore an object's previous internal state snapshot without exposing its private implementation details.
    stopRule: When state is already modeled as immutable value objects, keep previous references directly instead of building a Memento caretaker hierarchy.
  - patternName: Observer
    classification: GoF Behavioral
    problemSignals:
      [
        one state change triggering multiple independent side effects,
        decoupling domain action from notifications analytics or cache invalidation,
      ]
    whenToUse: Define a subscription mechanism to notify multiple observers about events that occur on the observed subject.
    stopRule: Prefer explicit direct calls when there is only one fixed listener and execution order must be immediately obvious.
  - patternName: State
    classification: GoF Behavioral
    problemSignals:
      [
        repeated if else or switch on status field across methods,
        finite state machine with strict transitions,
        invalid state flag combinations,
      ]
    whenToUse: Let an object alter its behavior when its internal state changes by encapsulating state-specific behavior and legal transitions into separate state objects.
    stopRule: For 2 or 3 passive states without state-specific methods, a TypeScript discriminated union is lighter than full State classes.
  - patternName: Strategy
    classification: GoF Behavioral
    problemSignals:
      [
        growing if else or switch statement selecting algorithm,
        multiple target installers,
        swappable policies or export formats,
      ]
    whenToUse: Define a family of algorithms, encapsulate each one in a separate class under a shared interface, and make them interchangeable inside a context.
    stopRule: If variants only differ by static data such as file paths or URLs, use data-driven configuration instead of copy-pasted Strategy classes.
  - patternName: Template Method
    classification: GoF Behavioral
    problemSignals:
      [
        near-identical multi-step workflows differing in one or two steps,
        duplicated skeleton around variable hooks,
      ]
    whenToUse: Define the skeleton of an algorithm in a base class while letting subclasses override specific steps without changing the overall structure.
    stopRule: Prefer Strategy or injected step callbacks over inheritance-based Template Method to avoid fragile base-class coupling.
  - patternName: Visitor
    classification: GoF Behavioral
    problemSignals:
      [
        running many distinct operations over a fixed ast or document node hierarchy,
        double dispatch across stable element types,
      ]
    whenToUse: Separate algorithms from the objects on which they operate across a stable hierarchy of element types.
    stopRule: In TypeScript, prefer exhaustive discriminated-union switches with never checks over OOP Visitor double-dispatch boilerplate unless node types are open.
---

# GoF Behavioral Design Patterns

Aligned with [Refactoring.Guru — Behavioral Patterns](https://refactoring.guru/design-patterns/behavioral-patterns). Behavioral patterns are concerned with algorithms and the assignment of responsibilities between objects.

## Canonical Reference (10 Patterns)

1. **Chain of Responsibility:** Passes a request through an ordered chain of handlers that process or forward it.
2. **Command:** Encapsulates a request as an object to decouple invoker from receiver (CLI commands, MCP tools, queues, undo).
3. **Iterator:** Traverses elements sequentially without exposing internal storage structure.
4. **Mediator:** Centralizes complex peer-to-peer communication to eliminate tangled cross-references.
5. **Memento:** Captures and restores state snapshots without breaking encapsulation.
6. **Observer:** Broadcasts events from a subject to dynamically subscribed observers.
7. **State:** Delegates behavior to state objects so an object changes behavior as its internal lifecycle state transitions.
8. **Strategy:** Encapsulates interchangeable algorithms behind a common interface.
9. **Template Method:** Fixes an algorithm's skeleton in a base class and lets subclasses override individual steps.
10. **Visitor:** Separates new operations from a stable object hierarchy via double dispatch.
