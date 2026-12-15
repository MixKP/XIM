---
title: Go Best Practices (Effective Go & Google Go Style)
category: language
tags: [language, go, golang, effective-go, interfaces, concurrency, errors]
summary: Deep idiomatic Go guide covering consumer-defined small interfaces, explicit %w error wrapping, flat guard clauses, context propagation, and bounded goroutines.
isCore: false
patterns:
  - patternName: Consumer-Defined Small Interfaces
    classification: Go Idiom
    problemSignals: [giant producer interface in go, java style IUserService in go, returning interface instead of concrete struct in go]
    whenToUse: Define small 1 to 2 method interfaces in the consumer package where they are used and return concrete structs from constructors ("Accept interfaces, return structs").
    stopRule: Do not define an interface in Go when there is only one concrete implementation and no external I/O boundary to fake in tests.
  - patternName: Explicit Error Wrapping (%w + errors.Is / errors.As)
    classification: Go Idiom
    problemSignals: [swallowed go error, logging and returning same error twice in go, panic used for normal error handling in go, string matching error messages]
    whenToUse: Handle every error immediately with flat early returns, wrap context at boundaries with `fmt.Errorf("action %s: %w", id, err)`, inspect with `errors.Is` or `errors.As`, and log only once at the top-level boundary.
    stopRule: Never use `panic` for expected runtime failures—reserve `panic` strictly for unrecoverable programmer bugs at startup.
  - patternName: Context Propagation & Bounded Goroutines
    classification: Go Idiom
    problemSignals: [fire and forget goroutine leak, storing context inside go struct, unbounded concurrent goroutines without cancellation]
    whenToUse: Pass `ctx context.Context` as the first parameter of blocking or I/O functions and bound concurrent work with `errgroup.Group` or explicit `WaitGroup` plus cancellation ownership.
    stopRule: Keep functions synchronous by default and let the caller decide whether to run them concurrently.
---

# Go Best Practices (_Effective Go_ & Google Go Style)

Grounded in _Effective Go_, the Google Go Style Guide, and Go Proverbs. Idiomatic Go values **clarity over cleverness, flat left-aligned control flow, explicit errors, and tiny consumer-side interfaces**.

## 1. "Accept Interfaces, Return Structs" (Consumer-Defined Interfaces)

Unlike Java or C#, Go interfaces are satisfied **implicitly**. Define tiny 1–2 method interfaces in the **caller/consumer package**—never export a 12-method `IOrderService` from the producer package.

```go
// Anti-pattern: Java-style producer interface with unnecessary methods
type IUserRepository interface {
    Create(u User) error
    Update(u User) error
    Delete(id string) error
    FindByID(id string) (User, error)
}

// Idiomatic Go: consumer declares only the single method it actually calls
type UserFinder interface {
    FindByID(ctx context.Context, id string) (User, error)
}

type ProfileService struct {
    users UserFinder
}

func NewProfileService(users UserFinder) *ProfileService {
    return &ProfileService{users: users}
}
```

## 2. Flat Guard Clauses & Explicit Error Wrapping (`%w`)

- Keep the happy path **left-aligned**—return errors early and avoid `else` after `return`.
- Add context when propagating errors upward with `%w` (`fmt.Errorf("read config %s: %w", path, err)`) so callers can match sentinel or typed errors via `errors.Is` / `errors.As`.
- **Log OR return an error—never both** (otherwise one failure creates 5 duplicate log lines).

```go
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

## 3. Useful Zero Values & Minimal Pointers

- Design structs so their zero value is safe and ready to use whenever possible (`var buf bytes.Buffer`).
- Avoid pointer-to-primitive (`*string`, `*int`) or pointer-to-slice (`*[]T`) unless tri-state optionality (like JSON PATCH) truly demands it.

## 4. Concurrency & `context.Context` Discipline

- Pass `ctx context.Context` as the **first parameter** of any function doing I/O or blocking work; **never** store `context.Context` inside a struct field.
- Never launch a `go func()` without knowing exactly how and when it terminates—use `golang.org/x/sync/errgroup` or a `sync.WaitGroup` tied to `ctx.Done()`.

## 5. Package Naming & Table-Driven Subtests

- Name packages with short, singular, lowercase nouns (`auth`, `storage`, `git`). Avoid stuttering (`auth.Token`, not `auth.AuthToken`) and ban `util`, `common`, or `helpers` packages.
- Write tests as clean table-driven slices with `t.Run(tc.name, func(t *testing.T) { ... })`.
