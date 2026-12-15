---
title: Java Best Practices (Modern Idiomatic Java 21+ & Effective Java)
category: language
tags: [language, java, effective-java, records, sealed-classes, optional, virtual-threads]
summary: Deep idiomatic Java 21+ guide combining Joshua Bloch's Effective Java with modern Data-Oriented Java (records, sealed types, pattern matching, virtual threads).
isCore: false
patterns:
  - patternName: Data-Oriented Java (Records + Sealed Interfaces + Exhaustive Switch)
    classification: Java Idiom
    problemSignals:
      [
        mutable java pojo boilerplate getters setters,
        closed domain hierarchy in java,
        java switch with default hiding new subtypes,
      ]
    whenToUse: Model immutable data carriers with Java `record` (validating invariants in compact constructors) and closed algebraic variants with `sealed interface` plus exhaustive pattern-matching `switch` expressions without a catch-all `default`.
    stopRule: Use a standard `final` class instead of a `record` when an entity genuinely requires mutable identity lifecycle or private non-component state.
  - patternName: Optional Return-Only & Immutable Collections
    classification: Java Idiom
    problemSignals:
      [
        java null pointer risk,
        optional as class field or method parameter,
        returning null list in java,
        mutable collection leaked from constructor,
      ]
    whenToUse: Return `Optional<T>` strictly for query return values that may be absent, return `List.of()` for empty collections, and defensively copy mutable inputs with `List.copyOf` / `Map.copyOf` (Effective Java Items 50 & 55).
    stopRule: Never wrap collections in `Optional<List<T>>` and never call `Optional.get()` without `orElseThrow`, `map`, or `orElse`.
  - patternName: Final Constructor Injection (No Field Reflection)
    classification: Java Idiom
    problemSignals:
      [
        java autowired field injection hard to unit test,
        mutable setter injection,
        overly public internal helper classes,
      ]
    whenToUse: Declare dependencies as `private final` fields injected via a single constructor so classes are immutable, fail-fast on missing dependencies, and testable with plain `new` without a DI container.
    stopRule: Keep classes and constructors package-private by default (Effective Java Item 15) unless explicitly part of a module's public API.
---

# Java Best Practices (Modern Idiomatic Java 21+ & Effective Java)

Grounded in _Effective Java (3rd Ed.)_ by Joshua Bloch and modern Java 21+ Data-Oriented Programming (Brian Goetz). Idiomatic modern Java favors **immutability, algebraic sealing, explicit constructor injection, and minimal boilerplate**.

## 1. Data-Oriented Java: `record` + `sealed interface` + Exhaustive `switch`

Stop writing 120-line mutable POJOs with hand-written getters, setters, `equals`, and `hashCode`. Use `record` with compact canonical constructors for invariant checks and `List.copyOf` for defensive immutability.

```java
// Anti-pattern: mutable POJO + string status + catch-all switch
public class PaymentResult {
    private String status;
    private String transactionId;
    private String errorReason;
    // ...getters, setters, nulls everywhere
}

// Idiomatic Java 21+: sealed algebraic hierarchy + records + exhaustive switch
public sealed interface PaymentResult permits PaymentResult.Approved, PaymentResult.Declined {
    record Approved(String transactionId, List<String> receiptLines) implements PaymentResult {
        public Approved {
            Objects.requireNonNull(transactionId, "transactionId must not be null");
            receiptLines = List.copyOf(receiptLines);
        }
    }

    record Declined(String reasonCode) implements PaymentResult {
        public Declined {
            Objects.requireNonNull(reasonCode, "reasonCode must not be null");
        }
    }
}

static String summarize(PaymentResult result) {
    return switch (result) {
        case PaymentResult.Approved(var txId, var lines) -> "approved:" + txId + " (" + lines.size() + ")";
        case PaymentResult.Declined(var code) -> "declined:" + code;
    };
}
```

Omitting `default` on a `sealed` switch guarantees a **compile error** if a new subtype is added later.

## 2. `Optional<T>` & Null-Safety Discipline (_Effective Java_ Items 49, 54, 55)

- Use `Optional<T>` **only** as a method return type when absence is an expected domain outcome (`Optional<User> findById(UserId id)`).
- **Never** use `Optional` as a field, constructor argument, method parameter, or map value.
- **Never** return `null` for a collection or array—return `List.of()`, `Set.of()`, or `Map.of()`.
- Validate public non-null parameters upfront with `Objects.requireNonNull(param, "param must not be null")`.

## 3. Constructor Injection & Package-Private Encapsulation (_Effective Java_ Items 15, 17, 18)

- Inject collaborators through a single constructor into `private final` fields—**never** use `@Autowired` field injection, which hides dependencies and prevents plain unit tests with `new`.
- Prefer composition over inheritance; make concrete classes `final` unless explicitly designed and documented for subclassing (_Item 19_).
- Default to package-private visibility for internal adapters and helpers; expose only the module's public contract.

## 4. Streams vs Imperative Loops (_Effective Java_ Item 45)

- Use Streams for clean, side-effect-free pipelines (`filter` -> `map` -> `toList()`).
- **Never** mutate external variables inside `.forEach(...)`.
- Switch to a plain `for` loop immediately if checked exceptions, multi-step state, or early returns make a Stream pipeline harder to read than a loop.

## 5. Resources & Java 21+ Virtual Threads (_Effective Java_ Item 9)

- Always acquire `AutoCloseable` resources inside `try-with-resources` (`try (var conn = dataSource.getConnection()) { ... }`).
- For I/O-bound concurrency on Java 21+, prefer clear blocking code running on **Virtual Threads** (`Executors.newVirtualThreadPerTaskExecutor()`) over unreadable nested `CompletableFuture` callback pyramids.
