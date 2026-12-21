---
title: "Kotlin 2.x Best Practices (Null Safety, Sealed Hierarchies, Coroutines, Flow & JVM Interop)"
category: language
tags: [language, kotlin, jvm, coroutines, flow, android, backend]
summary: "Comprehensive idiomatic Kotlin 2.x guide covering compile-time null safety (banning !!), val/data class/value class immutability, sealed interface exhaustive when, restrained scope functions, read-only collections & lazy Sequence pipelines, structured Coroutines & Flow, and defensive Java interop."
isCore: false
patterns:
  - patternName: "Compile-Time Null Safety (?. / ?:) & Banning Non-Null Assertions (!!)"
    classification: Kotlin Idiom
    problemSignals:
      [
        "Kotlin !! double-bang non-null assertion throwing NullPointerException at runtime",
        "verbose Java-style if (x != null) nesting instead of safe call ?. and Elvis ?:",
      ]
    whenToUse: 'Narrow nullable types cleanly via safe calls (`?.`), Elvis defaults/early returns (`val user = repo.find(id) ?: return null`), smart casts, or `requireNotNull(x) { "clear message" }` at explicit preconditions—never `!!`.'
    stopRule: "Never scatter `!!` across production code; if a value cannot be null by invariant, model it as a non-nullable type."
  - patternName: "Immutable val Properties, data class Copy Discipline & @JvmInline value class"
    classification: Kotlin Idiom
    problemSignals:
      [
        "mutable var properties and MutableList exposed on Kotlin data class",
        "primitive string IDs swapped accidentally instead of @JvmInline value class",
      ]
    whenToUse: "Default to `val` and immutable `data class`es holding read-only `List`/`Map` properties, update via `.copy(...)`, and wrap domain IDs/units in zero-overhead `@JvmInline value class OrderId(val value: String)`."
    stopRule: "Do not declare `data class` on JPA `@Entity` classes—generated `equals`/`hashCode`/`toString` break Hibernate proxies and lazy relations."
  - patternName: "Sealed Hierarchies (sealed interface) & Exhaustive when Expressions"
    classification: Kotlin Idiom
    problemSignals:
      [
        "nullable result + error string bag instead of Kotlin sealed interface outcome",
        "when statement with catch-all else branch hiding newly added subtypes",
      ]
    whenToUse: "Model closed domain states and outcomes as `sealed interface` hierarchies (`data object`, `data class`) and branch with exhaustive expression `when (outcome)` without a catch-all `else` so the compiler flags missing cases."
    stopRule: "Use `enum class` when variants carry only fixed constants without distinct per-variant payload fields."
  - patternName: "Restrained Scope Functions (let / apply / also) Without Nested Receiver Shadowing"
    classification: Kotlin Idiom
    problemSignals:
      [
        "nested let apply run also chains shadowing implicit it and this receivers",
        "using ?.let { ... } ?: run { ... } where plain if-else is far clearer",
      ]
    whenToUse: "Use `apply` for object configuration, `also` for transparent side-effects (logging), and `let` for concise non-null transforms—keeping scope chains flat (`<= 1` nesting level) and naming lambda parameters explicitly if nested."
    stopRule: "Replace `value?.let { ... } ?: run { ... }` with a standard `if (value != null) ... else ...` whenever the `let` block can itself return `null`."
  - patternName: "Read-Only Collection Contracts & Lazy Sequence Pipelines (asSequence) for Large Chains"
    classification: Kotlin Idiom
    problemSignals:
      [
        "chaining 5 filter map flatMap calls on huge Kotlin List allocating 5 intermediate lists",
        "exposing MutableList in public Kotlin API allowing caller mutation",
      ]
    whenToUse: "Expose read-only `List<T>`, `Set<T>`, and `Map<K, V>` on public contracts (backing with private `MutableList` internally), and switch multi-step transformations over large collections (`> 1,000` elements) to `.asSequence()` for lazy evaluation."
    stopRule: "Keep eager `List` chains for small collections (`<= 500` items) or single-step operations where `Sequence` lambda overhead is slower."
  - patternName: "Structured Concurrency Coroutines, Dispatcher Injection & CancellationException Rethrow"
    classification: Kotlin Idiom
    problemSignals:
      [
        "launching Kotlin coroutine in GlobalScope leaking work past lifecycle",
        "catching Exception in suspend function swallowing CancellationException",
        "blocking call on Dispatchers.Main or hardcoding Dispatchers.IO breaking tests",
      ]
    whenToUse: "Launch coroutines inside lifecycle-bound `CoroutineScope`s (`coroutineScope` / `supervisorScope`), inject `CoroutineDispatcher`s for deterministic `runTest` testing, and always rethrow `CancellationException` when catching broad exceptions."
    stopRule: "Never use `GlobalScope.launch` or `runBlocking` inside a `suspend` function or UI/event-loop thread."
  - patternName: "Cold Flow / StateFlow Reactive Streams Over Ad-Hoc Callback Listeners"
    classification: Kotlin Idiom
    problemSignals:
      [
        "nested callback interfaces leaking listeners instead of Kotlin Flow",
        "collecting Flow without lifecycle awareness or conflation",
      ]
    whenToUse: "Model async streams with cold `Flow<T>` (`map`, `flatMapLatest`, `catch`) and UI/shared state with `StateFlow<T>` (exposing read-only `StateFlow` backed by private `MutableStateFlow`), collecting inside structured scopes."
    stopRule: "Do not wrap a single one-shot async result in `Flow<T>`—use a plain `suspend fun`."
  - patternName: "Defensive Java Interop (Platform Type Narrowing & @JvmStatic / @JvmOverloads)"
    classification: Kotlin Idiom
    problemSignals:
      [
        "unannotated Java platform type T! leaking null into non-nullable Kotlin variable",
        "awkward Kotlin companion object or default parameter calls from Java callers",
      ]
    whenToUse: "Explicitly type values returned from unannotated Java APIs as nullable (`val raw: String? = javaApi.find()`) at the boundary, and annotate Kotlin APIs consumed by Java with `@JvmStatic`, `@JvmOverloads`, and `@Throws` where needed."
    stopRule: "Do not add `@JvmOverloads` or `@JvmStatic` on internal Kotlin-only classes with zero Java callers."
---

# Kotlin 2.x Best Practices

Grounded in the complete Kotlin curriculum and official Kotlin coding conventions. Idiomatic Kotlin leverages **compile-time null safety, immutable `val` / `data class` / `sealed interface` modeling, lazy `Sequence` pipelines, and structured Coroutines**.

## 1. Null Safety Without `!!`

```kotlin
fun resolveDisplayName(user: User?): String =
    user?.profile?.displayName?.takeIf { it.isNotBlank() } ?: "Guest"
```

## 2. `val`, `data class` & `@JvmInline value class`

- Default to `val`, expose read-only `List`/`Map` properties, and prevent ID mix-ups with `@JvmInline value class OrderId(val raw: String)`.

## 3. `sealed interface` & Exhaustive `when`

```kotlin
sealed interface PaymentOutcome {
    data class Captured(val receiptId: String) : PaymentOutcome
    data class Declined(val reason: String) : PaymentOutcome
}
```

## 4. Restrained Scope Functions

- Avoid nesting `let`/`apply`/`also` where `it`/`this` shadow each other. Prefer plain `if (x != null)` over `x?.let { ... } ?: run { ... }`.

## 5. Read-Only Collections & Lazy `Sequence`

- Expose `List<T>` (not `MutableList<T>`) on public boundaries, and use `.asSequence()` for multi-step pipelines over large collections (`> 1,000` items).

## 6. Structured Concurrency & `CancellationException`

```kotlin
suspend fun syncOrders(ioDispatcher: CoroutineDispatcher): List<Order> =
    withContext(ioDispatcher) {
        try {
            api.fetchOrders()
        } catch (ce: CancellationException) {
            throw ce
        } catch (ex: IOException) {
            emptyList()
        }
    }
```

- Never use `GlobalScope.launch` or swallow `CancellationException`.

## 7. `Flow` & `StateFlow`

- Use `suspend fun` for one-shot async work, cold `Flow<T>` for streams, and private `MutableStateFlow` exposed as read-only `StateFlow<T>` for state.

## 8. Defensive Java Interop

- Explicitly narrow unannotated Java platform types (`T!`) to nullable `T?` at the interop boundary.
