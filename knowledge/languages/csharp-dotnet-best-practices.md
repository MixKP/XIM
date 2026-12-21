---
title: "C# 12/13, .NET 8/9+ & ASP.NET Core Best Practices (Async, LINQ, EF Core & DI)"
category: language
tags: [language, csharp, dotnet, aspnet, async, linq, ef-core, di, backend]
summary: "Comprehensive idiomatic C# 12/13 & .NET 8/9+ guide covering Nullable Reference Types & records, end-to-end async/CancellationToken (zero .Result deadlocks), deterministic using & IHttpClientFactory, LINQ & Span<T> hygiene, EF Core AsNoTracking/projections, DI lifetime safety, ASP.NET Core ProblemDetails, and xUnit testing."
isCore: false
patterns:
  - patternName: "Nullable Reference Types Enabled, Immutable Records & Exhaustive Switch Expressions"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "NullReferenceException from disabled C# Nullable Reference Types",
        "mutable class DTO boilerplate instead of C# record and init-only properties",
        "long if-else type checks replaceable by C# pattern matching switch expression",
      ]
    whenToUse: "Enable `<Nullable>enable</Nullable>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, model DTOs and value objects as immutable `record` / `readonly record struct` types with `required` / `init` properties, and use pattern-matching `switch` expressions."
    stopRule: "Never silence nullable warnings with the null-forgiving `!` operator unless an invariant is genuinely proven immediately above."
  - patternName: "End-to-End Async/Await & CancellationToken Propagation (Zero .Result / .Wait() Deadlocks)"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "blocking .Result or .Wait() sync-over-async deadlock exhausting .NET thread pool",
        "async void method crashing process on unhandled exception",
        "ignoring CancellationToken across ASP.NET Core HTTP and database calls",
      ]
    whenToUse: "Keep async all the way down returning `Task` / `Task<T>` (never `async void` except UI event handlers), propagate `CancellationToken cancellationToken` through every controller, service, HTTP, and EF Core call, and never call `.Result` or `.Wait()`."
    stopRule: "Use `ValueTask<T>` only on benchmarked hot paths that frequently complete synchronously—default to `Task<T>`."
  - patternName: "Deterministic Disposal (using / await using) & IHttpClientFactory Socket Hygiene"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "creating new HttpClient() inside loop or request causing TIME_WAIT socket exhaustion",
        "leaking Stream SqlConnection or DbContext missing using disposal",
      ]
    whenToUse: "Dispose every `IDisposable` / `IAsyncDisposable` deterministically via `using var` / `await using var`, and inject typed/named `HttpClient` instances managed by `IHttpClientFactory` (or a long-lived `SocketsHttpHandler` with `PooledConnectionLifetime`)."
    stopRule: "Never instantiate and dispose `new HttpClient()` per HTTP request in server workloads."
  - patternName: "Materialized LINQ Discipline & Zero-Allocation Span<T> / ReadOnlySpan<T> Slicing"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "multiple enumeration of deferred IEnumerable LINQ query re-executing work",
        "allocating temporary substring strings in tight parsing loop instead of ReadOnlySpan",
        "calling .Count() > 0 instead of .Any() on IEnumerable",
      ]
    whenToUse: "Materialize deferred `IEnumerable<T>` sequences once (`ToList()` / `ToArray()`) when iterating more than once, check non-emptiness via `.Any()` instead of `.Count() > 0`, and use `ReadOnlySpan<char>` / `Span<T>` for zero-allocation slicing on hot parsing paths."
    stopRule: "Do not materialize an entire `IQueryable<T>` into memory with `.ToList()` before applying `.Where(...)` / `.Take(...)` filters."
  - patternName: "EF Core Read-Only AsNoTracking(), Explicit DTO Projections & Parameterized Queries"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "EF Core tracking all read-only query entities wasting memory and CPU",
        "EF Core N+1 lazy loading queries inside foreach loop",
        "raw SQL string concatenation in FromSqlRaw vulnerable to SQL injection",
      ]
    whenToUse: "Add `.AsNoTracking()` on read-only EF Core queries, project directly into `record` DTOs via `.Select(x => new OrderDto(...))` to fetch only needed columns and prevent N+1 queries, and use interpolated `FromSql($"...")` (never unparameterized `FromSqlRaw`)."
    stopRule: "Keep EF Core `DbContext` strictly scoped per request/unit-of-work—never share a single `DbContext` across concurrent threads."
  - patternName: "DI Service Lifetimes Hygiene (Ban Captive Scoped Dependencies Inside Singletons)"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "captive dependency injecting Scoped DbContext into Singleton service in .NET DI",
        "service locator anti-pattern calling IServiceProvider.GetRequiredService everywhere",
      ]
    whenToUse: "Align .NET DI lifetimes (`Singleton` -> `Singleton` only; `Scoped` per HTTP request; `Transient` stateless lightweight), enable `ValidateScopes` / `ValidateOnBuild`, and use `IServiceScopeFactory` when a `BackgroundService` needs a scoped `DbContext`."
    stopRule: "Never inject `IServiceProvider` into domain services to hide dependencies—declare explicit constructor dependencies."
  - patternName: "ASP.NET Core Endpoints, Options Pattern Validation & RFC 9457 ProblemDetails"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "scattered IConfiguration string lookups failing lazily at runtime in ASP.NET Core",
        "returning raw exception stack traces instead of RFC 9457 ProblemDetails",
      ]
    whenToUse: "Bind and validate configuration at startup with `AddOptions<BillingOptions>().BindConfiguration(...).ValidateDataAnnotations().ValidateOnStart()`, return typed `Results.Created` / `ActionResult<T>`, and standardize errors with `AddProblemDetails()` + `IExceptionHandler`."
    stopRule: "Keep Minimal API handlers and Controllers thin—delegate domain rules to focused use-case services."
  - patternName: "Structured ILogger Message Templates & Fast xUnit / WebApplicationFactory Testing"
    classification: C# / .NET Idiom
    problemSignals:
      [
        "string interpolation inside ILogger.LogInformation breaking structured log indexing",
        "slow brittle tests hitting shared external database instead of fakes or WebApplicationFactory",
      ]
    whenToUse: "Pass message templates (`logger.LogInformation(\"Created order {OrderId}\", order.Id)`) or `[LoggerMessage]` source generators (never `$\"...\"` interpolation in log calls), and pair fast plain xUnit domain tests with `WebApplicationFactory<Program>` integration tests."
    stopRule: "Never log secrets, bearer tokens, or raw PII payloads in structured log properties."
---

# C# 12/13, .NET 8/9+ & ASP.NET Core Best Practices

Grounded in the complete C# and .NET / ASP.NET Core curriculum. Idiomatic .NET combines **Nullable Reference Types, immutable `record`s, end-to-end `async`/`CancellationToken`, `IHttpClientFactory`, lean EF Core projections, and strict DI lifetime hygiene**.

## 1. Nullable Reference Types, Records & Pattern Matching

```csharp
public sealed record CreateOrderRequest(string CustomerId, decimal Amount);

public static string DescribeStatus(OrderStatus status) => status switch
{
    OrderStatus.Pending => "awaiting-payment",
    OrderStatus.Paid => "confirmed",
    OrderStatus.Cancelled => "voided",
    _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
};
```

## 2. Async/Await & `CancellationToken` Everywhere

- Never call `.Result` or `.Wait()` on a `Task` (causes thread-pool starvation and deadlocks), never write `async void` outside UI event handlers, and pass `CancellationToken` through every async boundary.

## 3. `using` Disposal & `IHttpClientFactory`

- Use `using var` / `await using var` for streams and connections, and register typed clients with `builder.Services.AddHttpClient<BillingClient>(...)` instead of `new HttpClient()` per call.

## 4. LINQ & `ReadOnlySpan<T>`

- Filter on `IQueryable<T>` **before** calling `ToListAsync(ct)`. Use `.Any()` instead of `.Count() > 0`, materialize `IEnumerable<T>` once when iterating repeatedly, and use `ReadOnlySpan<char>` on allocation-sensitive parsers.

## 5. EF Core `AsNoTracking()` & Projections

- Add `.AsNoTracking()` for read queries, select directly into DTO `record`s (eliminating over-fetching and N+1 lazy loads), and use safe interpolated `FromSql($"...")`.

## 6. DI Lifetimes & `IServiceScopeFactory`

- Never capture a `Scoped` service (`DbContext`) inside a `Singleton`. Enable `ValidateScopes` + `ValidateOnBuild` and create explicit scopes via `IServiceScopeFactory` inside `BackgroundService`.

## 7. Options Validation & RFC 9457 `ProblemDetails`

- Validate configuration at boot via `.ValidateDataAnnotations().ValidateOnStart()` and map domain failures centrally via `IExceptionHandler` + `ProblemDetails`.

## 8. Structured `ILogger` & xUnit Testing

- Use structured templates (`_logger.LogInformation("Order {OrderId} placed", order.Id)`) or `[LoggerMessage]` source generation—never `$"..."` interpolation—and test HTTP contracts with `WebApplicationFactory<Program>`.
