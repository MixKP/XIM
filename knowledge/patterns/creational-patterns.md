---
title: GoF Creational Design Patterns (Refactoring.Guru)
category: design-pattern
tags: [design-patterns, gof, creational, refactoring-guru]
summary: Canonical catalog of all 5 GoF Creational Design Patterns with Refactoring.Guru intent and anti-slop YAGNI stop-rules.
isCore: false
patterns:
  - patternName: Factory Method
    classification: GoF Creational
    problemSignals:
      [
        creator coupled to concrete product classes,
        extensible product instantiation by subtype,
        polymorphic object creation hook,
      ]
    whenToUse: Define an interface for creating objects in a creator class or interface while allowing subclasses or concrete creators to alter the type of objects created.
    stopRule: Do not build a Creator hierarchy when there is only one concrete product or when a plain constructor or static creation function (Simple Factory) suffices.
  - patternName: Abstract Factory
    classification: GoF Creational
    problemSignals:
      [
        families of related objects,
        cross-platform ui or driver suite,
        mismatched sibling components,
        switching coupled providers together,
      ]
    whenToUse: Produce families of related or dependent objects without specifying their concrete classes so sibling components always remain compatible.
    stopRule: Skip Abstract Factory when objects do not form a coupled family that must vary together.
  - patternName: Builder
    classification: GoF Creational
    problemSignals:
      [
        telescoping constructor with many optional parameters,
        multi-step object assembly,
        complex immutable configuration or query construction,
      ]
    whenToUse: Construct complex objects step by step so the same construction process can produce different configurations without huge parameter lists.
    stopRule: Prefer a plain typed options object over a Builder class when construction is a single flat step with simple defaults.
  - patternName: Prototype
    classification: GoF Creational
    problemSignals:
      [
        cloning pre-configured object templates,
        copying polymorphic objects through an interface,
        repeating expensive object initialization,
      ]
    whenToUse: Copy existing objects through a clone contract without making client code dependent on their concrete classes.
    stopRule: Use object spread or structuredClone for plain data records that have no polymorphic behavior.
  - patternName: Singleton
    classification: GoF Creational
    problemSignals: [strict single shared process resource, legacy global instance access]
    whenToUse: Ensure a class has only one instance while providing a global access point to that instance.
    stopRule: Avoid Singleton in modern Clean Code—it creates hidden global state and hurts testability; instantiate once in the Composition Root and pass via constructor injection instead.
---

# GoF Creational Design Patterns

Aligned with [Refactoring.Guru — Creational Patterns](https://refactoring.guru/design-patterns/creational-patterns). Creational patterns provide object creation mechanisms that increase flexibility and reuse of existing code.

## Canonical Reference (5 Patterns)

1. **Factory Method:** Declares a factory method in a creator base/interface so subclasses decide which concrete product to instantiate. Distinct from a _Simple Factory_ function.
2. **Abstract Factory:** Creates entire families of related objects without binding client code to concrete product classes.
3. **Builder:** Separates step-by-step construction of a complex object from its representation, eliminating telescoping constructors.
4. **Prototype:** Clones existing objects via a shared interface without coupling to concrete implementations.
5. **Singleton:** Restricts instantiation to one global instance. Prefer **Composition Root (Pure DI)** over Singleton for testable applications.
