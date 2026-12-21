---
title: Go Best Practices (Core Fundamentals, Slices, Maps, Structs, Interfaces, Concurrency & Effective Go)
category: language
tags:
  [
    language,
    go,
    golang,
    effective-go,
    slices,
    maps,
    structs,
    pointers,
    interfaces,
    generics,
    concurrency,
    errors,
    testing,
  ]
summary: Comprehensive idiomatic Go guide covering var/:=, typed iota constants, runes, loops, slice capacity/aliasing, nil-map safety, structs/receivers, defer/io streams, consumer interfaces, %w errors, channels/mutexes, and table-driven tests.
isCore: false
patterns:
  - patternName: Consumer-Defined Small Interfaces
    classification: Go Idiom
    problemSignals:
      [
        giant producer interface in go,
        java style IUserService in go,
        returning interface instead of concrete struct in go,
      ]
    whenToUse: 'Define small 1 to 2 method interfaces in the consumer package where they are used and return concrete structs from constructors ("Accept interfaces, return structs").'
    stopRule: "Do not define an interface in Go when there is only one concrete implementation and no external I/O boundary to fake in tests."
  - patternName: Explicit Error Wrapping (%w + errors.Is / errors.As)
    classification: Go Idiom
    problemSignals:
      [
        swallowed go error,
        logging and returning same error twice in go,
        panic used for normal error handling in go,
        string matching error messages,
      ]
    whenToUse: 'Handle every error immediately with flat early returns, wrap context at boundaries with `fmt.Errorf("action %s: %w", id, err)`, inspect with `errors.Is` or `errors.As`, and log only once at the top-level boundary.'
    stopRule: "Never use `panic` for expected runtime failures—reserve `panic` strictly for unrecoverable programmer bugs at startup."
  - patternName: Context Propagation & Bounded Goroutines
    classification: Go Idiom
    problemSignals:
      [
        fire and forget goroutine leak,
        storing context inside go struct,
        unbounded concurrent goroutines without cancellation,
      ]
    whenToUse: "Pass `ctx context.Context` as the first parameter of blocking or I/O functions and bound concurrent work with `errgroup.Group` or explicit `WaitGroup` plus cancellation ownership."
    stopRule: "Keep functions synchronous by default and let the caller decide whether to run them concurrently."
  - patternName: Variables, Typed Constants (iota), Runes & Structured Logging
    classification: Go Idiom
    problemSignals:
      [
        go variable shadowing with := in inner if block,
        magic integer enum constants without typed iota in go,
        fmt.Println unstructured debug prints in production go,
        string byte vs utf8 rune indexing bug in go,
      ]
    whenToUse: "Use `var x T` for zero-valued declarations (including nil slices `var items []Order`) and `:=` for initialized locals without shadowing outer `err` or state in nested blocks; define enum-like constants with a distinct type plus `iota` starting at an invalid/unknown zero value (`Unknown = iota`); iterate UTF-8 characters as `rune`s (`for _, r := range s`); and use `log/slog` for structured production logging."
    stopRule: "Never expose untyped integer magic constants across package APIs when a named type (`type Status uint8`) enforces compile-time type safety."
  - patternName: Slice Capacity Preallocation, Backing-Array Aliasing & Nil-Map Safety
    classification: Go Idiom
    problemSignals:
      [
        panic assignment to entry in nil map in go,
        go slice append mutating shared backing array,
        memory leak slicing small prefix from huge byte slice,
        relying on go map iteration order,
      ]
    whenToUse: "Preallocate known slice capacity with `make([]T, 0, n)` (never `make([]T, n)` followed by `append`), detach sub-slices from large or shared backing arrays via `slices.Clone(sub)` or 3-index slicing `s[:k:k]`, always initialize writable maps with `make(map[K]V, n)` or `map[K]V{}` before assignment, check map keys via `val, ok := m[k]`, and sort keys with `slices.Sorted(maps.Keys(m))` when deterministic order matters."
    stopRule: "Never pass `*[]T` or `*map[K]V` pointers merely to avoid copying—slice and map values are already tiny fixed-size descriptors."
  - patternName: Structs, Value vs Pointer Receivers & Composition Embedding
    classification: Go Idiom
    problemSignals:
      [
        mixing value and pointer receivers on same go struct,
        copying sync.Mutex or atomic struct by value in go,
        positional struct literal breaking when field added,
        misusing go struct embedding as oop class inheritance,
      ]
    whenToUse: "Instantiate structs with named fields (`Order{ID: id}`), design useful zero-value structs, use pointer receivers (`func (s *Service)`) consistently across a type whenever any method mutates fields, holds a `sync.Mutex`/`atomic`, or avoids copying large structs, and keep `mu sync.Mutex` as a private named field rather than embedding locks publicly."
    stopRule: "Do not return `*T` heap pointers for small immutable value types (`Money`, `Point`, `DateRange`) when value semantics avoid `nil` checks and GC pressure."
  - patternName: Functions, Defer Loop Hygiene & Streaming io.Reader/io.Writer
    classification: Go Idiom
    problemSignals:
      [
        defer file.Close inside long go for loop exhausting file descriptors,
        named return values naked return obscuring go function logic,
        loading entire large file into memory instead of streaming io.Reader,
        ignoring Close error on writable go file,
      ]
    whenToUse: "Keep functions left-aligned with early error guards, extract per-item I/O inside loops into a helper function so `defer f.Close()` executes at the end of each iteration rather than accumulating until the outer function returns, check `Close()` errors on writable files (`errors.Join`), accept `io.Reader` / `io.Writer` interfaces instead of `*os.File` or full-file `[]byte` buffers, and avoid naked `return` statements."
    stopRule: "Use named return parameters only when a `defer` block must join/modify the returned `err` or when godoc requires disambiguating identical return types."
  - patternName: Channel Ownership, Mutex vs Channel Choice & Table-Driven Subtests
    classification: Go Idiom
    problemSignals:
      [
        closing go channel from receiver or multiple senders panic,
        data race on concurrent go map read and write,
        overcomplicating simple state lock with channels,
        monolithic go test without t.Run table cases,
      ]
    whenToUse: "Protect shared in-memory state (maps, caches, counters) with `sync.Mutex` / `sync.RWMutex` / `sync/atomic` and reserve channels + `select` for pipeline handoff, worker pools, or cancellation signals; ensure only the owning sender closes a channel; verify concurrency with `go test -race ./...`; and write unit tests as table-driven slices run via `t.Run(tc.name, ...)`."
    stopRule: "Never replace a straightforward `sync.RWMutex` struct guard with channels when there is no goroutine ownership transfer or pipeline coordination."
---

# Go Best Practices (Core Fundamentals, Slices, Maps, Structs, Concurrency & _Effective Go_)

Grounded in the complete Go language curriculum (variables, constants, formatting, control flow, loops, arrays, slices, maps, functions, structs, pointers, interfaces, generics, and concurrency), _Effective Go_, the Google Go Style Guide, and Go Proverbs. Idiomatic Go values **clarity over cleverness, flat left-aligned control flow, explicit errors, and tiny consumer-side interfaces**.

## 1. Variables (`var` vs `:=`), Typed Constants (`iota`), Runes & Formatting (`fmt` / `slog`)

- **`var` vs `:=` & Shadowing Prevention:** Use `var x T` when declaring a zero-valued variable (`var items []Order`, `var buf bytes.Buffer`) or package-level symbol; use `:=` for initialized locals inside functions. Watch for accidental shadowing inside `if` / `for` blocks (`val, err := ...` creates a brand-new `err` scoped only to that block!).
- **Typed `const` Enums with `iota`:** Give closed constant groups a dedicated type (`type OrderStatus uint8`) and reserve `0` for `OrderStatusUnknown = iota` so an uninitialized struct never silently defaults to a valid business state.
- **Strings, Bytes & UTF-8 Runes:** A Go `string` is an immutable sequence of UTF-8 **bytes**, not characters—`len("สวัสดี")` returns byte count, not character count. Iterate Unicode code points with `for _, r := range text` (`rune`), count characters with `utf8.RuneCountInString(text)`, and assemble strings in loops via `strings.Builder`.
- **Explicit Numeric Conversions & `time.Duration`:** Go prohibits implicit narrowing/widening between `int`, `int32`, `int64`, and `float64`—convert explicitly and guard against overflow. Represent durations with `time.Duration` (`5 * time.Second`), never bare `int` timeouts.
- **Formatting Verbs (`fmt`) vs Structured Logging (`log/slog`):** Use `fmt.Errorf` / `fmt.Sprintf` with `%w` (errors), `%q` (quoted strings), `%d` (integers), `%v` / `%+v` (values/struct fields), and `%T` (type). In production services, emit structured logs via stdlib `log/slog` rather than unstructured `fmt.Println`.

```go
type OrderStatus uint8

const (
    OrderStatusUnknown OrderStatus = iota
    OrderStatusPending
    OrderStatusPaid
)
```

## 2. Control Flow: Left-Aligned Guards, `switch` & Unified `for` / `range` Loops

- **Flat Guard Clauses:** Keep the happy path **left-aligned**—check errors and preconditions early, return immediately, and omit `else` after `return` (`if err := validate(req); err != nil { return err }`).
- **Clean `switch` (Zero Fall-Through):** Go `switch` cases break automatically and support comma-separated lists (`case "json", "yaml":`), expressionless conditions (`switch { case n < 0: ... }`) replacing `if-else` chains, and type switches (`switch v := payload.(type)`).
- **Go's Unified `for` Loop & `range` Value-Copy Rule:**
  - Classic 3-clause (`for i := 0; i < n; i++`) or Go 1.22+ integer range (`for i := range n`).
  - Condition-only (`for scanner.Scan()`) and infinite loop (`for { select { case <-ctx.Done(): return ctx.Err() ... } }`).
  - **`range` Copies Values:** In `for i, item := range orders`, `item` is a **copy** of `orders[i]`. Mutating `item.Status` does **not** update the slice—mutate via `orders[i].Status = ...` instead.

## 3. Arrays vs Slices: Capacity (`make`), Backing-Array Aliasing & `slices` Helpers

- **Arrays vs Slices:** Fixed-length arrays (`[16]byte`) are value types copied in full on assignment; almost all Go code uses **slices** (`[]T`), which are lightweight 24-byte headers (`ptr`, `len`, `cap`) pointing to a backing array.
- **Preallocate Capacity Correctly (`make([]T, 0, n)`):** When the target size is known, always allocate length `0` with capacity `n` (`out := make([]Order, 0, len(in))`)—calling `make([]Order, len(in))` followed by `append` creates `2*n` elements with `n` leading zero values!
- **Nil Slice vs Empty Slice:** Prefer `var out []Order` (`len(out) == 0`, zero allocation) internally; use `out := []Order{}` only at JSON serialization edges when callers require `[]` instead of `null`.
- **Backing-Array Aliasing & Memory Pinning:** Slicing a small window (`head := hugeBuf[:32]`) keeps the entire multi-megabyte backing array alive in memory, and `append(head, ...)` can silently overwrite `hugeBuf[32]`. Detach with `slices.Clone(hugeBuf[:32])` or 3-index slicing `hugeBuf[:32:32]`.

```go
func extractHeader(raw []byte) []byte {
    if len(raw) < 32 {
        return slices.Clone(raw)
    }
    return slices.Clone(raw[:32])
}
```

## 4. Maps: Nil-Map Panic Trap, Comma-Ok Lookups & Deterministic Ordering

- **Initialize Before Writing:** Reading from or ranging over a `nil` map is safe (returns the zero value), **writing to a `nil` map panics at runtime** (`assignment to entry in nil map`). Always initialize writable maps with `make(map[string]User, expectedSize)` or `map[string]User{}`.
- **Comma-Ok Idiom & Zero-Byte Sets:** Distinguish a missing key from a stored zero value via `user, ok := users[id]`. Delete entries with `delete(users, id)`. Model sets with `map[string]struct{}` (`struct{}{}` consumes 0 bytes).
- **Deterministic Iteration & Concurrency Safety:** Go intentionally randomizes `for k, v := range m` order—sort keys explicitly with `slices.Sorted(maps.Keys(m))` whenever deterministic output is needed. Plain maps are **not** goroutine-safe; concurrent map read+write crashes the process fatally (`fatal error`, unrecoverable by `recover()`). Protect shared maps with `sync.RWMutex` or `sync.Map`.

## 5. Functions, Multiple Returns, `defer` Loop Hygiene & Streaming `io.Reader` / `io.Writer`

- **Multiple Return Values & Functional Options:** Return `(Value, error)` with `error` always last. Avoid naked `return` statements on named return values except in tiny `defer` error-joining helpers. Use variadic functional options (`opts ...ClientOption`) when constructors accumulate optional settings.
- **`defer` Executes at Function Exit (Never Inside Long Loops):** Placing `defer f.Close()` directly inside a `for` loop leaks every file descriptor until the outer function returns. Extract each iteration into a dedicated helper function so `defer` runs immediately per file, and capture `Close()` errors on writable files via `errors.Join`:

```go
func writeReport(filePath string, payload []byte) (err error) {
    file, err := os.Create(filePath)
    if err != nil {
        return fmt.Errorf("create report %s: %w", filePath, err)
    }
    defer func() {
        err = errors.Join(err, file.Close())
    }()

    if _, err = file.Write(payload); err != nil {
        return fmt.Errorf("write report %s: %w", filePath, err)
    }
    return nil
}
```

- **Stream With `io.Reader` & `io.Writer`:** Accept `io.Reader` / `io.Writer` instead of `*os.File` or full-file `[]byte` buffers so functions stream bounded memory and unit-test in memory with `strings.NewReader` / `bytes.Buffer`.

## 6. Structs, Pointers, Value vs Pointer Receivers & Safe Composition

- **Named Literals & Useful Zero Values:** Always construct structs with explicit field names (`User{ID: id, Email: email}`), never positional literals that silently break when fields are reordered. Design structs so their zero value is valid (`var buf bytes.Buffer`).
- **Pointer Restraint:** Avoid pointer-to-primitive (`*string`, `*int`) unless tri-state `nil` is domain-meaningful (e.g., JSON PATCH), and **never** use `*[]T`, `*map[K]V`, or `*SomeInterface`.
- **Consistent Receiver Rule:** If **any** method on struct `T` mutates fields, holds a `sync.Mutex`/`atomic` value, or avoids copying a large struct, use pointer receivers (`func (s *Service)`) on **all** methods of `T`. Never copy a struct containing a `sync.Mutex`, and keep locks as private named fields (`mu sync.Mutex`) rather than embedded types that leak `Lock()`/`Unlock()` onto your public API.

## 7. Consumer-Defined Small Interfaces, Generics & Explicit Error Wrapping (`%w`)

- **"Accept Interfaces, Return Structs":** Go interfaces are satisfied **implicitly**. Define tiny 1–2 method interfaces in the **consumer package**—never export a 12-method Java-style `IOrderService` from the producer package. Verify interface conformance at compile time with `var _ UserFinder = (*PostgresUserStore)(nil)`.
- **Pragmatic Generics:** Use Go generics (`[T any]`, `[K comparable, V any]`, `cmp.Ordered`) for reusable data structures and slice/map helpers (`slices`, `maps`); do not add type parameters when a tiny 1-method interface is clearer.
- **Explicit Error Wrapping (`%w`):** Wrap context upward with `fmt.Errorf("load order %s: %w", id, err)`, match sentinel/typed errors with `errors.Is` / `errors.As` (never substring-match `err.Error()`), **log OR return an error—never both**, and reserve `panic` strictly for unrecoverable startup invariants.

```go
type UserFinder interface {
    FindByID(ctx context.Context, id string) (User, error)
}

type ProfileService struct {
    users UserFinder
}

func NewProfileService(users UserFinder) *ProfileService {
    return &ProfileService{users: users}
}

func LoadConfig(path string) (Config, error) {
    raw, err := os.ReadFile(path)
    if err != nil {
        return Config{}, fmt.Errorf("read config %s: %w", path, err)
    }

    var cfg Config
    if err := json.Unmarshal(raw, &cfg); err != nil {
        return Config{}, fmt.Errorf("parse config %s: %w", path, err)
    }

    return cfg, nil
}
```

## 8. Concurrency (`context.Context`, Channels vs Mutexes, `errgroup`) & Table-Driven Tests

- **`context.Context` First Parameter:** Pass `ctx context.Context` as the **first parameter** of any I/O or blocking function; **never** store `context.Context` inside a struct field.
- **Bounded Goroutines:** Keep functions synchronous by default and let callers add concurrency. Never launch a fire-and-forget `go func()` without clear cancellation and shutdown ownership—use `golang.org/x/sync/errgroup` (`errgroup.WithContext(ctx)`) or a `sync.WaitGroup` tied to `ctx.Done()`.
- **Mutex vs Channel Choice & Channel Ownership:** Use `sync.Mutex` / `sync.RWMutex` / `sync/atomic` to guard shared in-memory state (caches, counters, maps). Use channels + `select` for ownership transfer, worker pipelines, and cancellation signals—and enforce **sender-only `close(ch)`** (closing from a receiver or twice panics).
- **Package Naming & Table-Driven Subtests:** Name packages with short, singular, lowercase nouns (`auth`, `storage`, `git`), avoid stuttering (`auth.Token`, not `auth.AuthToken`), ban `util`/`common`/`helpers`, write table-driven tests with `t.Run(tc.name, func(t *testing.T) { ... })`, and run `go test -race ./...` in CI.
