---
title: Java Best Practices (Core Fundamentals, OOP, Collections, NIO, Concurrency & Modern Java 21+)
category: language
tags:
  [
    language,
    java,
    oop,
    collections,
    generics,
    exceptions,
    nio-files,
    java-time,
    streams,
    concurrency,
    effective-java,
    records,
    sealed-classes,
    optional,
    virtual-threads,
  ]
summary: Comprehensive idiomatic Java & Effective Java guide covering primitives/wrappers, Strings, methods, OOP pillars, Records/Sealed types, Collections/Generics, java.time/RegEx, Exceptions/NIO.2 Files, Lambdas/Streams, and Virtual Threads.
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
    whenToUse: "Model immutable data carriers with Java `record` (validating invariants in compact constructors) and closed algebraic variants with `sealed interface` plus exhaustive pattern-matching `switch` expressions without a catch-all `default`."
    stopRule: "Use a standard `final` class instead of a `record` when an entity genuinely requires mutable identity lifecycle or private non-component state."
  - patternName: Optional Return-Only & Immutable Collections
    classification: Java Idiom
    problemSignals:
      [
        java null pointer risk,
        optional as class field or method parameter,
        returning null list in java,
        mutable collection leaked from constructor,
      ]
    whenToUse: "Return `Optional<T>` strictly for query return values that may be absent, return `List.of()` for empty collections, and defensively copy mutable inputs with `List.copyOf` / `Map.copyOf` (Effective Java Items 50 & 55)."
    stopRule: "Never wrap collections in `Optional<List<T>>` and never call `Optional.get()` without `orElseThrow`, `map`, or `orElse`."
  - patternName: Final Constructor Injection (No Field Reflection)
    classification: Java Idiom
    problemSignals:
      [
        java autowired field injection hard to unit test,
        mutable setter injection,
        overly public internal helper classes,
      ]
    whenToUse: "Declare dependencies as `private final` fields injected via a single constructor so classes are immutable, fail-fast on missing dependencies, and testable with plain `new` without a DI container."
    stopRule: "Keep classes and constructors package-private by default (Effective Java Item 15) unless explicitly part of a module's public API."
  - patternName: Primitive vs Wrapper Discipline, BigDecimal Money & StringBuilder Loops
    classification: Java Idiom
    problemSignals:
      [
        java == string or wrapper comparison bug,
        autoboxing NullPointerException or loop allocation overhead,
        double floating point money precision bug in java,
        string concatenation with + inside java loop,
      ]
    whenToUse: "Prefer primitives (`int`, `long`, `double`, `boolean`) over boxed wrappers (`Integer`, `Long`, `Double`, `Boolean`) to avoid autoboxing overhead and unboxing `NullPointerException`s; compare `String` and wrapper values with `.equals()` / `Objects.equals()` (never `==`); use `BigDecimal(String)` for monetary arithmetic; and use `StringBuilder` for dynamic string assembly inside loops."
    stopRule: "Do not wrap single-expression non-loop string concatenations in manual `StringBuilder` boilerplate (`javac` compiles single-statement concatenations via `StringConcatFactory` automatically)."
  - patternName: "OOP Pillars: Interfaces, Rich Enums, Composition & Encapsulation"
    classification: Java Idiom
    problemSignals:
      [
        deep fragile java class inheritance hierarchy,
        magic int or string status constants instead of java enum,
        public mutable fields leaking internal state,
        abstract class vs interface choice in java,
      ]
    whenToUse: "Program to behavioral `interface` contracts, model fixed state/type sets with rich `enum` types (`EnumSet`/`EnumMap`) rather than magic `int`/`String` constants, keep fields `private` (`private final` by default) with defensive copies (`List.copyOf`), mark `@Override` explicitly, prefer static nested classes over non-static inner classes, and favor composition (`has-a`) over deep `extends` inheritance."
    stopRule: "Use an `abstract class` instead of an `interface` only when closely related subclasses genuinely share protected state or non-public template skeleton logic."
  - patternName: Java Collections, Generics (PECS) & Comparator Sorting
    classification: Java Idiom
    problemSignals:
      [
        java ArrayList vs LinkedList vs HashSet vs HashMap selection,
        ConcurrentModificationException removing items in for-each loop,
        raw generic types or wildcard variance mismatch,
        broken equals without hashCode on HashMap key or HashSet element,
      ]
    whenToUse: "Declare variables by interface (`List`, `Set`, `Map`, `Deque`) backed by `ArrayList` (default list), `ArrayDeque` (queue/stack), `HashSet`/`LinkedHashSet`, and `HashMap`/`LinkedHashMap`; implement `equals` and `hashCode` together on map keys/set elements; remove during traversal via `removeIf(...)` or `Iterator.remove()`; apply PECS bounded wildcards (`? extends T` producer, `? super T` consumer); and sort with `Comparator.comparing(...)`."
    stopRule: "Never use raw types (`List` without `<T>`), legacy synchronized `Vector`/`Hashtable`/`Stack`, or `LinkedList` for indexed/iteration workloads."
  - patternName: Try-With-Resources, NIO.2 Files/Path & java.time Discipline
    classification: Java Idiom
    problemSignals:
      [
        unclosed java FileInputStream BufferedReader Scanner or JDBC connection leak,
        legacy java.io.File silent boolean failure,
        java.util.Date SimpleDateFormat thread safety bug,
        empty catch block swallowing java exception,
      ]
    whenToUse: "Acquire every `AutoCloseable` (`BufferedReader`, `InputStream`, `Scanner`, `Stream<Path>`, JDBC `Connection`) inside `try-with-resources`; use `java.nio.file.Path` and `Files` with explicit `StandardCharsets.UTF_8` and path-traversal normalization instead of legacy `java.io.File`; use immutable thread-safe `java.time` (`Instant`, `LocalDate`, `ZonedDateTime`, `Duration`, `DateTimeFormatter`) instead of `Date`/`SimpleDateFormat`; and throw specific exceptions preserving `cause`."
    stopRule: "Never swallow exceptions in empty `catch` blocks, never catch `Throwable` or `Error`, and never recompile `Pattern.compile(...)` inside hot loops."
  - patternName: Thread-Safe Concurrency, ExecutorService & Java 21+ Virtual Threads
    classification: Java Idiom
    problemSignals:
      [
        spawning raw new Thread per task in java,
        race condition on shared mutable HashMap or counter across threads,
        blocking platform thread pool exhaustion,
        java lambda mutating external captured variable,
      ]
    whenToUse: "Submit concurrent work to managed `ExecutorService` instances (`Executors.newVirtualThreadPerTaskExecutor()` on Java 21+ for blocking I/O, bounded platform pools for CPU-bound tasks) instead of spawning raw `new Thread(...)`; eliminate race conditions with immutable data, `ConcurrentHashMap`, `AtomicLong`/`LongAdder`, or explicit locks; and keep Lambdas and Stream pipelines pure and side-effect-free."
    stopRule: "Never synchronize on `String` literals or boxed primitives, and avoid `parallelStream()` for blocking I/O or small collections."
---

# Java Best Practices (Core Fundamentals, OOP, Collections, NIO & Modern Java 21+)

Grounded in the complete Java language curriculum (core types, methods, OOP, Collections, Generics, `java.time`, RegEx, Exceptions, NIO.2 Files, Lambdas/Streams, and Concurrency), _Effective Java (3rd Ed.)_ by Joshua Bloch, and modern Java 21+ Data-Oriented Programming (Brian Goetz). Idiomatic Java favors **immutability, strict type safety, algebraic sealing, explicit resource management, and minimal boilerplate**.

## 1. Types, Primitives vs Wrappers, Strings, Casting & BigDecimal

- **Primitives Over Boxed Wrappers (_Effective Java_ Item 61):** Prefer `int`, `long`, `double`, and `boolean` over `Integer`, `Long`, `Double`, and `Boolean` except inside generic type arguments (`List<Integer>`). Unboxing a `null` wrapper throws `NullPointerException`, and autoboxing inside loops silently allocates millions of throwaway objects.
- **Value Equality (Never `==` on `String` or Wrappers):** `==` compares object identity, not value. Because the JVM caches `Integer` values in `-128..127` and interns compile-time `String` literals, `==` appears to work in trivial tests and breaks in production. Always use `.equals(...)` or `Objects.equals(a, b)`.
- **Safe Narrowing Casts & Exact Money:** Avoid silent overflow from `(int) longValue`—use `Math.toIntExact(longValue)` when narrowing. Never use `float` or `double` for currency (`0.1 + 0.2 != 0.3`); use `new BigDecimal("19.99")` (from `String`, never `new BigDecimal(0.1)`) or integer minor units (`long amountCents`).
- **`String` Immutability, Text Blocks & `StringBuilder`:** Use Java Text Blocks (`"""..."""`) for multi-line SQL/JSON/HTML, specify `StandardCharsets.UTF_8` explicitly on byte conversions, and use `StringBuilder` when concatenating strings dynamically inside loops.
- **Arrays vs Collections & `var`:** Use primitive arrays (`int[]`, `byte[]`) for compact numeric/binary buffers (format with `Arrays.toString(...)`, copy with `Arrays.copyOf(...)`); use `List<T>` everywhere else. Use `var` only when the right-hand side makes the concrete type unmistakable (`var users = new ArrayList<User>();`).

```java
// Anti-pattern: wrapper identity trap, floating-point money, O(n^2) string loop
Integer left = 1000;
Integer right = 1000;
boolean brokenEqual = (left == right); // false!
double price = 0.1 + 0.2;              // 0.30000000000000004

// Idiomatic Java: Objects.equals, BigDecimal(String), StringBuilder in loops
boolean exactEqual = Objects.equals(left, right); // true
BigDecimal total = new BigDecimal("0.10").add(new BigDecimal("0.20"));
int safeCount = Math.toIntExact(42L);

var csvBuilder = new StringBuilder();
for (String sku : skus) {
    if (!csvBuilder.isEmpty()) {
        csvBuilder.append(',');
    }
    csvBuilder.append(sku);
}
```

## 2. Methods, Control Flow, Switch Expressions & Bounded Recursion

- **Arrow `switch` Expressions:** Prefer `switch (status) { case PAID, SHIPPED -> ...; }` over legacy `switch` statements with `break`—arrow cases cannot accidentally fall through and force every branch to yield a value.
- **Guard Clauses & Input Validation:** Validate public method preconditions upfront (`Objects.requireNonNull`, range checks throwing `IllegalArgumentException`) and return early to keep nesting shallow (`<= 4`).
- **Overloading & Varargs Discipline (_Effective Java_ Items 52 & 53):** Avoid overloading methods with the same number of parameters and convertible types (e.g., `remove(int)` vs `remove(Integer)`). Give methods distinct names instead (`removeAt(int)` vs `removeValue(Integer)`).
- **Bounded Recursion Only:** The JVM does **not** perform tail-call optimization (TCO). Use recursion only for strictly bounded structures (balanced trees, shallow ASTs); convert deep linear recursion to an iterative loop or explicit `ArrayDeque` stack to prevent `StackOverflowError`.

## 3. OOP Pillars: Classes, Constructors, Modifiers, Composition, Interfaces & Enums

- **Minimal Accessibility (_Effective Java_ Item 15):** Order visibility from narrowest to widest: `private` -> package-private (default, no modifier) -> `protected` -> `public`. Keep internal adapters and helpers package-private; expose only the module's public contract.
- **Constructor Injection & `private final` Encapsulation:** Inject collaborators through a single constructor into `private final` fields—never use `@Autowired` field injection or mutable setter bags. Defensively copy mutable inputs (`List.copyOf(items)`) and never return internal mutable arrays/lists directly.
- **Composition Over Inheritance (_Effective Java_ Items 18 & 19):** Favor `has-a` composition behind small `interface` contracts over deep `extends` class hierarchies. Mark concrete classes `final` unless explicitly designed for subclassing, and always annotate overridden methods with `@Override`.
- **`interface` vs `abstract class`:** Use `interface` for behavioral contracts and capabilities (supporting multiple implementation). Reserve `abstract class` for closely related types that genuinely share protected template state.
- **Static Nested Classes Over Inner Classes (_Effective Java_ Item 24):** Declare nested helper classes `static` by default; a non-static inner class holds an implicit reference to the enclosing instance and silently retains memory.
- **Rich `enum` Types Over Magic Constants (_Effective Java_ Item 34):** Replace `public static final int STATUS_OPEN = 1` with type-safe `enum` classes carrying fields and behavior, paired with `EnumSet` and `EnumMap` for O(1) bitmask/array speed.

```java
public enum OrderStatus {
    PENDING(false),
    PAID(false),
    CANCELLED(true);

    private final boolean isTerminal;

    OrderStatus(boolean isTerminal) {
        this.isTerminal = isTerminal;
    }

    public boolean isTerminal() {
        return isTerminal;
    }
}
```

## 4. Data-Oriented Java 21+: `record` + `sealed interface` + Exhaustive `switch`

Stop writing 120-line mutable POJOs with hand-written getters, setters, `equals`, and `hashCode`. Use `record` with compact canonical constructors for invariant checks and `List.copyOf` for defensive immutability.

```java
// Anti-pattern: mutable POJO + string status + catch-all switch
public class PaymentResult {
    private String status;
    private String transactionId;
    private String errorReason;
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

## 5. Collections Framework, Generics (PECS), `Iterator` & `Comparator` Sorting

- **Program to Collection Interfaces:** Declare `List<T>`, `Set<T>`, `Map<K, V>`, and `Deque<T>` on variables, parameters, and return types—not concrete `ArrayList` or `HashMap`.
- **Pick the Right Implementation:**
  - `ArrayList`: Default `List` for indexed access and cache-friendly iteration (nearly always faster than `LinkedList`).
  - `ArrayDeque`: Default FIFO queue and LIFO stack (replaces legacy synchronized `Stack` and `LinkedList`).
  - `HashSet` / `LinkedHashSet` / `TreeSet`: O(1) uniqueness, insertion-ordered uniqueness, or sorted uniqueness.
  - `HashMap` / `LinkedHashMap` / `EnumMap`: O(1) key-value lookup, insertion-ordered map, or enum-keyed map.
  - `List.of(...)`, `Set.of(...)`, `Map.of(...)`, `List.copyOf(...)`: Unmodifiable collection factories (reject `null` elements cleanly).
- **`equals` & `hashCode` Contract:** Every class used as a `HashMap` key or `HashSet` element must override **both** `equals` and `hashCode` consistently (records generate both automatically).
- **Safe Removal Without `ConcurrentModificationException`:** Never call `list.remove(item)` inside an enhanced `for (var item : list)` loop. Use `list.removeIf(Order::isExpired)` or `Iterator.remove()`.
- **Generics & PECS (_Effective Java_ Items 26 & 31):** Never use raw types (`List` instead of `List<String>`). Apply **PECS** (_Producer `extends`, Consumer `super`_): `void copy(List<? extends T> source, List<? super T> target)`.
- **Sorting (`Comparable` & `Comparator`):** Sort collections via `list.sort(Comparator.comparingInt(Order::priority).thenComparing(Order::createdAt))` instead of hand-written anonymous comparators or subtraction tricks (`a - b` overflows on negative `int` values; always use `Integer.compare(a, b)`).

## 6. `Optional<T>`, `java.time` Date/Time & Precompiled RegEx

- **`Optional<T>` Discipline (_Effective Java_ Items 49, 54, 55):**
  - Use `Optional<T>` **only** as a method return type when absence is an expected domain outcome (`Optional<User> findById(UserId id)`).
  - **Never** use `Optional` as a field, constructor argument, method parameter, or map value, and **never** call `.get()` without checking (`orElseThrow`, `map`, `orElseGet`).
  - **Never** return `null` for a collection or array—return `List.of()`, `Set.of()`, or `Map.of()`.
- **Modern `java.time` API:** Always use immutable, thread-safe `java.time` types (`Instant` for UTC timestamps, `LocalDate` / `LocalTime` / `LocalDateTime` for calendar values, `ZonedDateTime` for timezone-aware instants, `Duration` / `Period`, and `DateTimeFormatter`). **Never** use legacy mutable `java.util.Date`, `Calendar`, or thread-unsafe `SimpleDateFormat`.
- **Precompiled `Pattern` for RegEx:** Hoist `private static final Pattern SKU_PATTERN = Pattern.compile("^[A-Z]{3}-\\d{4}$");` as a constant—never call `String.matches(...)` or `Pattern.compile(...)` inside tight loops, and avoid nested quantifiers that trigger catastrophic backtracking (ReDoS).

## 7. Exceptions, `try-with-resources` & NIO.2 File Handling (`Path` & `Files`)

- **Always Use `try-with-resources` (_Effective Java_ Item 9):** Acquire every `AutoCloseable` (`BufferedReader`, `InputStream`, `Scanner`, JDBC `Connection`, `Files.lines(path)`, `Files.list(dir)`) in a `try (...)` header so resources close deterministically even when exceptions occur.
- **Prefer `java.nio.file.Path` & `java.nio.file.Files` Over Legacy `java.io.File`:** Legacy `File.delete()` / `File.mkdir()` silently returns `false` without explaining why. `Files.delete(path)`, `Files.readString(path, StandardCharsets.UTF_8)`, `Files.writeString(...)`, and `Files.newBufferedReader(...)` throw descriptive `IOException`s, support atomic moves, and handle symlinks cleanly.
- **Path-Traversal Guard:** When resolving user-supplied filenames under a base directory, always normalize and verify containment before reading or writing:

```java
Path baseDir = Path.of("/var/app/exports").toAbsolutePath().normalize();
Path target = baseDir.resolve(requestedFileName).normalize();
if (!target.startsWith(baseDir)) {
    throw new IllegalArgumentException("Path escapes export directory: " + requestedFileName);
}

try (var reader = Files.newBufferedReader(target, StandardCharsets.UTF_8)) {
    return reader.lines().limit(1_000).toList();
}
```

- **Meaningful Exceptions (_Effective Java_ Items 69–77):** Use exceptions only for exceptional failures, never for normal control flow. Reuse standard exceptions (`IllegalArgumentException`, `IllegalStateException`, `UnsupportedOperationException`, `NoSuchElementException`), preserve the original `cause` when wrapping (`new StorageException("Failed to read " + path, ioEx)`), and **never** leave a `catch` block empty or catch `Throwable`/`Error`.

## 8. Lambdas, Streams & Concurrency (`ExecutorService`, Race Safety & Virtual Threads)

- **Pure Lambdas & Streams (_Effective Java_ Item 45):** Use functional interfaces (`Function`, `Predicate`, `Supplier`, `Consumer`), method references (`Order::totalCents`), and side-effect-free Stream pipelines (`filter` -> `map` -> `toList()`). **Never** mutate external variables inside `.forEach(...)`. Switch to a plain `for` loop immediately when checked exceptions, multi-step state, or early returns make a Stream harder to read.
- **Managed Executors Over Raw `new Thread(...)`:** Do not spawn unbounded raw `new Thread(runnable).start()` calls in application code. Submit tasks to managed `ExecutorService` pools and close them deterministically with `try-with-resources` (Java 19+ `ExecutorService` implements `AutoCloseable`).
- **Race Condition Prevention:** Never share unsynchronized mutable fields (`int count`, `HashMap`, `ArrayList`) across threads. Prefer immutable snapshots (`record` / `List.copyOf`), `ConcurrentHashMap`, `AtomicLong` / `LongAdder`, or explicit `ReentrantLock`—and never synchronize on `String` literals or boxed primitives.
- **Java 21+ Virtual Threads for I/O Concurrency:** For I/O-bound workloads (HTTP, database, file/RPC calls), prefer clear blocking code on **Virtual Threads** (`Executors.newVirtualThreadPerTaskExecutor()`) over unreadable nested `CompletableFuture` callback pyramids, while reserving bounded platform thread pools for CPU-bound work and avoiding `parallelStream()` on blocking I/O.

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    List<Future<String>> futures = urls.stream()
        .map(url -> executor.submit(() -> fetchBody(url)))
        .toList();

    var results = new ArrayList<String>(futures.size());
    for (var future : futures) {
        results.add(future.get());
    }
    return List.copyOf(results);
}
```
