---
title: "C# 12/13 & .NET 8/9+ Best Practices (Core Fundamentals, OOP, Files/Exceptions, LINQ, Async, EF Core & DI)"
category: language
tags:
  [
    language,
    csharp,
    dotnet,
    aspnet,
    oop,
    generics,
    exceptions,
    files,
    async,
    linq,
    span,
    ef-core,
    di,
    xunit,
    backend,
  ]
summary: "Comprehensive idiomatic C# 12/13 & .NET 8/9+ guide covering the complete W3Schools C# curriculum (types/decimal/const vs static readonly, TryParse/InvariantCulture, Math, StringComparison.Ordinal, pattern-matching switch, loops/arrays/collections, methods/overloading/named args, OOP/sealed/records/properties/interfaces/enums, System.IO files & throw; exceptions) plus LINQ/Span<T>, async/CancellationToken, EF Core AsNoTracking, DI lifetimes, Options/ProblemDetails, and xUnit."
isCore: false
patterns:
  - patternName: "Core Types, decimal Money, Safe TryParse (InvariantCulture), StringComparison.Ordinal & Nullable Reference Types"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "NullReferenceException from disabled C# Nullable Reference Types or null-forgiving ! abuse"
      - "C# double or float floating point money precision bug instead of decimal"
      - "int.Parse or Convert.ToInt32 crashing on Console.ReadLine user input or locale decimal comma"
      - "public const DLL versioning trap instead of static readonly or culture-sensitive string == Turkish I bug"
    whenToUse: "Enable `<Nullable>enable</Nullable>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>`, store currency as `decimal` (`19.99m`) or `long` minor units, prefer `static readonly` over `public const` for versioned constants, parse external/user input with `TryParse(..., CultureInfo.InvariantCulture, out var value)`, specify `MidpointRounding` on `Math.Round`, compare strings with `StringComparison.Ordinal` / `OrdinalIgnoreCase`, and use `StringBuilder` inside loops."
    stopRule: "Never silence nullable warnings with `!` unless an invariant is proven immediately above, and never use `double`/`float` for monetary arithmetic."
  - patternName: "Exhaustive Pattern-Matching switch Expressions, Loops, Arrays (1D / [,] / [][]) & Dictionary.TryGetValue"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "long if-else type checks or switch statement fall-through replaceable by C# pattern-matching switch expression"
      - "mutating List or collection inside foreach loop throwing InvalidOperationException"
      - "C# Dictionary ContainsKey followed by indexer double lookup instead of TryGetValue"
      - "exposing mutable T[] array or multidimensional/jagged array instead of IReadOnlyList or collection expression"
    whenToUse: "Replace nested `if/else` and legacy `switch` statements with exhaustive pattern-matching `switch` expressions (relational, property, list patterns), iterate safely with `foreach`, use `Index` (`^1`) / `Range` (`1..^1`), C# 12 collection expressions (`[.. a, .. b]`), and `IReadOnlyList<T>` contracts, distinguish rectangular `T[,]` vs jagged `T[][]`, and read dictionaries once via `TryGetValue`."
    stopRule: "Never call `dict.ContainsKey(k)` immediately followed by `dict[k]`, and never mutate a collection while iterating it with `foreach`."
  - patternName: "Methods, ThrowIf* Guard Clauses, Overloading Over Public Default Params, Named Arguments & Try* Contracts"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "C# optional default parameter baked into caller IL breaking public library binary versioning"
      - "cryptic boolean flag arguments at C# call sites without named arguments"
      - "missing ArgumentNullException.ThrowIfNull or ThrowIfNullOrWhiteSpace precondition guard"
      - "allocating heap arrays on hot varargs calls instead of C# 13 params ReadOnlySpan"
    whenToUse: "Validate public method inputs upfront with `ArgumentNullException.ThrowIfNull`, `ArgumentException.ThrowIfNullOrWhiteSpace`, and `ArgumentOutOfRangeException.ThrowIfNegativeOrZero`; prefer explicit method overloads over optional default parameters on public multi-assembly APIs; use named arguments for boolean/ambiguous flags; return immutable `record`s or `bool Try*([NotNullWhen(true)] out T? value)`; and use `params ReadOnlySpan<T>` on allocation-sensitive varargs."
    stopRule: "Do not add mutable `ref`/`out` parameter sprawl when returning a typed `record` or discriminated outcome is clearer."
  - patternName: "OOP Pillars: Immutability (record / init / required), sealed Classes, Primary Constructors, Interfaces & Enum.IsDefined"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "mutable class DTO boilerplate or public mutable fields instead of C# record and required init properties"
      - "unsealed concrete C# class allowing accidental inheritance or hiding base method with new instead of override"
      - "mutating C# 12 primary constructor parameter or duplicating it with an auto-property"
      - "unvalidated integer cast to C# enum like (OrderStatus)999 without Enum.IsDefined"
    whenToUse: "Model DTOs and value objects as immutable `record` / `readonly record struct` with `required` / `init` properties, mark concrete classes `sealed` by default, keep visibility narrow (`private` -> `internal` -> `public`), program to small `I*` `interface` ports (`abstract class` only for shared protected template state), use `virtual`/`override` (never `new` hiding), keep C# 12 primary constructor dependencies read-only, and validate external enum values with `Enum.IsDefined`."
    stopRule: "Never expose public mutable fields or accept unvalidated external integer casts into a C# `enum`."
  - patternName: "Exceptions (throw; Over throw ex;), Deterministic Disposal (using / await using), Safe System.IO & IHttpClientFactory"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "C# throw ex inside catch block resetting original exception stack trace instead of bare throw;"
      - "empty catch block swallowing C# exception or using File.ReadAllText on huge file instead of ReadLinesAsync"
      - "creating new HttpClient() inside loop or request causing TIME_WAIT socket exhaustion"
      - "leaking Stream SqlConnection or DbContext missing using disposal or Path.Combine path traversal"
    whenToUse: "Preserve stack traces with bare `throw;` (or wrap with `InnerException`) and use `catch (...) when (...)` filters; dispose every `IDisposable` / `IAsyncDisposable` via `using var` / `await using var`; inject `HttpClient` via `IHttpClientFactory`; stream large files asynchronously with `File.ReadLinesAsync` / `FileStream`; and guard user filenames via `Path.GetFullPath` containment checks."
    stopRule: "Never write `throw ex;` inside a `catch` block, never swallow exceptions silently, and never instantiate `new HttpClient()` per HTTP request."
  - patternName: "Materialized LINQ Discipline, IQueryable Filtering & Zero-Allocation Span<T> / ReadOnlySpan<T> Slicing"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "multiple enumeration of deferred IEnumerable LINQ query re-executing work"
      - "calling .ToList() on IQueryable before Where or Take pulling entire database table into RAM"
      - "allocating temporary substring strings in tight parsing loop instead of ReadOnlySpan"
      - "calling .Count() > 0 instead of .Any() on IEnumerable"
    whenToUse: "Apply `.Where(...)`, `.OrderBy(...)`, and `.Take(...)` on `IQueryable<T>` before materializing, materialize deferred `IEnumerable<T>` sequences once (`ToList()` / `ToArray()`) when iterating repeatedly, check non-emptiness via `.Any()` instead of `.Count() > 0`, and slice strings/buffers on hot paths with `ReadOnlySpan<char>` / `Span<T>`."
    stopRule: "Do not materialize an entire `IQueryable<T>` into memory before filtering, and do not force `Span<T>` into cold business code where plain strings are clearer."
  - patternName: "End-to-End Async/Await, CancellationToken, TimeProvider & EF Core AsNoTracking() DTO Projections"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "blocking .Result or .Wait() sync-over-async deadlock exhausting .NET thread pool"
      - "async void method crashing process on unhandled exception or ignoring CancellationToken"
      - "EF Core tracking all read-only query entities wasting memory or N+1 lazy loading queries inside foreach loop"
      - "raw SQL string concatenation in FromSqlRaw vulnerable to SQL injection"
    whenToUse: 'Keep async all the way down returning `Task` / `Task<T>` (zero `.Result`/`.Wait()` or `async void`), propagate `CancellationToken` across HTTP and DB calls, inject `TimeProvider` instead of calling `DateTime.UtcNow` directly, add `.AsNoTracking()` and `.Select(x => new Dto(...))` projections on read-only EF Core queries, and use interpolated `FromSql($"...")`.'
    stopRule: "Keep EF Core `DbContext` strictly scoped per request/unit-of-work—never share one `DbContext` across concurrent threads."
  - patternName: "DI Service Lifetimes (ValidateOnBuild), Validated IOptions<T>, RFC 9457 ProblemDetails, [LoggerMessage] & xUnit"
    classification: "C# / .NET Idiom"
    problemSignals:
      - "captive dependency injecting Scoped DbContext into Singleton service in .NET DI"
      - "service locator anti-pattern calling IServiceProvider.GetRequiredService everywhere"
      - "scattered IConfiguration string lookups failing lazily or returning raw stack traces instead of ProblemDetails"
      - "string interpolation inside ILogger.LogInformation breaking structured log indexing"
    whenToUse: "Align .NET DI lifetimes (`Singleton` -> `Singleton` only; use `IServiceScopeFactory` inside `BackgroundService`), enable `ValidateScopes` + `ValidateOnBuild`, validate config at startup via `AddOptions<T>().BindConfiguration(...).ValidateDataAnnotations().ValidateOnStart()`, return typed `Results` / RFC 9457 `ProblemDetails`, log with message templates or `[LoggerMessage]`, and test with xUnit + `WebApplicationFactory<Program>`."
    stopRule: 'Never inject `IServiceProvider` to hide dependencies, never pass `$"..."` interpolated strings into `ILogger`, and never log secrets or PII.'
---

# C# 12/13 & .NET 8/9+ Best Practices

Grounded in the complete **W3Schools C# Curriculum** (`w3schools.com/cs/index.php`: syntax, variables/constants, data types, casting, user input, operators, `Math`, strings, booleans, `if`/`switch`, loops, 1D & multidimensional arrays, methods/parameters/named args/overloading, OOP/classes/constructors/access modifiers/properties/inheritance/polymorphism/abstraction/interfaces/enums, `System.IO` files, and `try`/`catch`/`finally` exceptions) upgraded to **C# 12/13 & .NET 8/9+**.

---

## 1. Types, Strings, Casting, Safe Parsing (`TryParse`), `Math` & Nullable Safety

- **Project Hygiene & Nullable Reference Types:** Use file-scoped namespaces (`namespace Acme.Billing;`), top-level `Program.cs` entry points, and enable `<Nullable>enable</Nullable>` plus `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` in `.csproj`. Express intent with clear names (use `/// <summary>` XML docs only on public library contracts—zero noisy narrative `//` comments).
- **Value vs Reference Types & Exact Money (`decimal`):** Use `int`, `long`, `bool`, `char`, and `double` for scientific/measured values, but **always** use `decimal` (`19.99m`) or `long` minor units (`amountCents`) for financial calculations—never `float` or `double`.
- **`const` vs `static readonly`:** Reserve `const` strictly for eternal compile-time constants (`const int MinutesPerHour = 60;`). Use `public static readonly` for configurable limits or cross-assembly values—`const` values are baked into caller IL at compile time and go stale when a library updates.
- **Safe Casting, User Input & `Math`:** Avoid silent overflow on narrowing casts `(int)longValue` (use `checked((int)longValue)` when range isn't proven). Never call `int.Parse(Console.ReadLine()!)` or `Convert.ToDouble(input)` on untrusted input—parse with `TryParse` and `CultureInfo.InvariantCulture`. Specify `MidpointRounding.AwayFromZero` vs `ToEven` explicitly on `Math.Round`, and clamp bounds with `Math.Clamp`.
- **Strings (`StringComparison.Ordinal`, Raw Literals & `StringBuilder`):** Strings are immutable. Always pass `StringComparison.Ordinal` or `StringComparison.OrdinalIgnoreCase` on `.Equals`, `.StartsWith`, and `.IndexOf` (and `StringComparer.OrdinalIgnoreCase` on dictionaries) to avoid locale bugs (such as Turkish `i`/`I`) and improve speed. Use raw string literals (`"""..."""`) for JSON/SQL templates and `StringBuilder` inside loops.

```csharp
namespace Acme.Billing;

using System.Globalization;
using System.Text;

public static class InputParser
{
    public static readonly int MaxBatchSize = 500;

    public static bool TryParseUnitPrice(string? rawInput, out decimal unitPrice)
    {
        if (
            decimal.TryParse(
                rawInput,
                NumberStyles.Number,
                CultureInfo.InvariantCulture,
                out var parsed
            ) && parsed >= 0m
        )
        {
            unitPrice = Math.Round(parsed, 2, MidpointRounding.AwayFromZero);
            return true;
        }

        unitPrice = 0m;
        return false;
    }

    public static bool IsCsvExtension(string fileName) =>
        fileName.EndsWith(".csv", StringComparison.OrdinalIgnoreCase);

    public static string JoinSkus(IReadOnlyList<string> skus)
    {
        var builder = new StringBuilder(skus.Count * 12);
        for (var i = 0; i < skus.Count; i++)
        {
            if (i > 0)
            {
                builder.Append(',');
            }
            builder.Append(skus[i]);
        }
        return builder.ToString();
    }
}
```

---

## 2. Control Flow, Exhaustive `switch` Expressions, Loops, Arrays & Collections

- **Guard Clauses & Exhaustive `switch` Expressions:** Flatten nested `if`/`else` chains with early returns. Replace legacy `switch` statements with pattern-matching `switch` expressions (relational, property, and list patterns) so every branch yields a value and cannot fall through.
- **Loops (`foreach`, `for`, `while`, `do...while`, `break`/`continue`):** Prefer `foreach` for read-only traversal (zero off-by-one bugs; never add/remove items from a `List<T>` while iterating with `foreach`). Use `for` when index arithmetic is required.
- **Arrays (`T[]`, Multidimensional `T[,]`, Jagged `T[][]`) & Modern Collections:**
  - Use `Index` (`items[^1]`) and `Range` (`items[1..^1]`) for clean slicing, and C# 12 collection expressions (`IReadOnlyList<string> labels = ["priority", .. extraLabels];`).
  - Use rectangular `int[,]` for dense contiguous 2D grids (`grid.GetLength(0)`, `grid.GetLength(1)`) and jagged `int[][]` when row lengths vary or inner rows are passed as `Span<int>`.
  - Expose read-only collection interfaces (`IReadOnlyList<T>`, `IReadOnlyDictionary<TKey, TValue>`, or `FrozenDictionary<TKey, TValue>` for read-heavy static maps), and **always** look up dictionaries in one probe with `TryGetValue`—never `ContainsKey` + indexer.

```csharp
public static decimal CalculateDiscountRate(OrderStatus status, decimal subtotal) =>
    (status, subtotal) switch
    {
        (OrderStatus.Cancelled, _) => 0m,
        (OrderStatus.Paid, >= 1_000m) => 0.15m,
        (OrderStatus.Paid, >= 250m) => 0.05m,
        (OrderStatus.Pending or OrderStatus.Paid, >= 0m) => 0m,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
    };

public static bool TryFindSkuPrice(
    IReadOnlyDictionary<string, decimal> catalog,
    string sku,
    out decimal price) => catalog.TryGetValue(sku, out price);
```

---

## 3. Methods, Parameters, Overloading vs Default Arguments & `ThrowIf*` Guards

- **Upfront Precondition Validation (.NET 8+):** Use built-in throw helpers at method entry—`ArgumentNullException.ThrowIfNull(order)`, `ArgumentException.ThrowIfNullOrWhiteSpace(sku)`, `ArgumentOutOfRangeException.ThrowIfNegativeOrZero(quantity)`.
- **Method Overloading vs Default Parameters:** C# compiles optional parameter default values (`string region = "TH"`) **into the caller's IL**. On public multi-assembly library APIs, prefer explicit method overloads forwarding to one core method so changing a default never breaks binary callers; reserve optional defaults for internal helpers and trailing `CancellationToken cancellationToken = default`.
- **Named Arguments & `Try*` / `params ReadOnlySpan<T>`:** Pass named arguments at call sites whenever boolean or same-typed parameters would otherwise be opaque (`ExportAsync(includeArchived: true, maxRows: 250)`). Return immutable `record`s or standard `bool Try*([NotNullWhen(true)] out T? result)` instead of mutable `ref` parameter bags. In C# 13+, prefer `params ReadOnlySpan<T>` on hot varargs helpers to avoid heap array allocations.

```csharp
public sealed class ReportExporter
{
    public Task<string> ExportAsync(string tenantId, CancellationToken cancellationToken = default) =>
        ExportAsync(tenantId, includeArchived: false, maxRows: 1_000, cancellationToken);

    public Task<string> ExportAsync(
        string tenantId,
        bool includeArchived,
        int maxRows,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(tenantId);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(maxRows);
        return RunExportAsync(tenantId, includeArchived, maxRows, cancellationToken);
    }

    public static int SumPositive(params ReadOnlySpan<int> values)
    {
        var total = 0;
        foreach (var value in values)
        {
            if (value > 0)
            {
                total += value;
            }
        }
        return total;
    }

    private Task<string> RunExportAsync(
        string tenantId,
        bool includeArchived,
        int maxRows,
        CancellationToken cancellationToken) =>
        Task.FromResult($"{tenantId}:{includeArchived}:{maxRows}:{cancellationToken.CanBeCanceled}");
}
```

---

## 4. OOP Pillars: `record`, `sealed` Classes, Constructors, Properties, Interfaces & `enum`s

- **Records & `sealed` by Default:** Model immutable DTOs, value objects, and domain events as `public sealed record` (or `readonly record struct` for small <=16-byte values). Mark concrete classes `sealed` unless intentionally designed for subclassing (prevents fragile base-class coupling and enables JIT devirtualization).
- **Constructors, Primary Constructors (C# 12) & Properties:** Keep fields `private` (never expose public mutable fields). Expose state via `{ get; init; }` with `required` or `{ get; private set; }` properties. In C# 12 Primary Constructors (`public sealed class OrderService(IOrderRepository orders)`), treat captured parameters as read-only dependencies—never mutate them or shadow them with duplicate auto-properties.
- **Access Modifiers:** Narrowest scope first: `private` -> `private protected` -> `internal` (with `[assembly: InternalsVisibleTo("Acme.Tests")]` for unit tests) -> `protected` -> `public`.
- **Composition, `interface` vs `abstract class` & Polymorphism (`virtual`/`override`):** Follow .NET Framework Design Guidelines by naming interfaces `IOrderRepository` (small, focused ports) and favor composition over deep inheritance. Reserve `abstract class` for closely related types sharing protected template behavior. Always use `override` for polymorphic specialization—**never** shadow inherited methods with `new`.
- **Safe `enum` Design:** Define an explicit zero default (`None = 0` or `Unknown = 0`), apply `[Flags]` with bit-shifted powers of two (`1 << 0`, `1 << 1`) for bitmasks, and **always validate external integer/API enum inputs with `Enum.IsDefined(value)`** because C# allows arbitrary casts like `(OrderStatus)999`.

```csharp
public enum OrderStatus
{
    Unknown = 0,
    Pending = 1,
    Paid = 2,
    Cancelled = 3,
}

public interface IClock
{
    DateTimeOffset UtcNow { get; }
}

public sealed record CreateOrderRequest
{
    public required string CustomerId { get; init; }
    public required decimal Amount { get; init; }
    public required OrderStatus Status { get; init; }
}

public sealed class OrderValidator(IClock clock)
{
    public bool IsValid(CreateOrderRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return !string.IsNullOrWhiteSpace(request.CustomerId)
            && request.Amount > 0m
            && Enum.IsDefined(request.Status)
            && request.Status != OrderStatus.Unknown
            && clock.UtcNow.Year >= 2024;
    }
}
```

---

## 5. Exceptions, Disposal & `System.IO` Files (`throw;`, `using`, `ReadLinesAsync` & `IHttpClientFactory`)

- **Preserve Stack Traces (`throw;` Over `throw ex;`):** Inside `catch (Exception ex)`, **never** write `throw ex;`—it overwrites the original stack trace and hides the real failing line. Use bare `throw;` to rethrow or `throw new StorageException("Failed to load invoice", ex);` to wrap while keeping `InnerException`. Use exception filters (`catch (IOException ex) when (ex.HResult == -2147024864)`) to avoid unnecessary stack unwinding, and never leave empty `catch {}` blocks.
- **Deterministic Disposal (`using var` / `await using var`) & `IHttpClientFactory`:** Dispose every `IDisposable` / `IAsyncDisposable` (`FileStream`, `StreamReader`, `DbConnection`, `DbContext`) deterministically with `using var` / `await using var`. Never instantiate `new HttpClient()` per request (exhausts `TIME_WAIT` sockets)—register typed clients via `builder.Services.AddHttpClient<BillingClient>(...)`.
- **Safe Async `System.IO` File Handling:** Never buffer unknown/large files into memory with `File.ReadAllText`—stream line-by-line with `await foreach (var line in File.ReadLinesAsync(path, Encoding.UTF8, ct))` or `FileStream` with `FileOptions.Asynchronous`. Always normalize and verify user-supplied filenames with `Path.GetFullPath` to block path traversal:

```csharp
public static async Task<int> CountNonEmptyLinesAsync(
    string rootDirectory,
    string relativeFileName,
    CancellationToken cancellationToken)
{
    var fullRoot = Path.GetFullPath(rootDirectory);
    var rootWithSeparator = fullRoot.EndsWith(Path.DirectorySeparatorChar)
        ? fullRoot
        : fullRoot + Path.DirectorySeparatorChar;
    var candidatePath = Path.GetFullPath(Path.Combine(fullRoot, relativeFileName));

    if (!candidatePath.StartsWith(rootWithSeparator, StringComparison.Ordinal))
    {
        throw new UnauthorizedAccessException("File path escapes allowed root directory.");
    }

    var count = 0;
    try
    {
        await foreach (
            var line in File.ReadLinesAsync(candidatePath, Encoding.UTF8, cancellationToken)
        )
        {
            if (!string.IsNullOrWhiteSpace(line))
            {
                count++;
            }
        }
        return count;
    }
    catch (IOException)
    {
        throw;
    }
}
```

---

## 6. LINQ (`IQueryable` vs `IEnumerable`) & Zero-Allocation `Span<T>` / `ReadOnlySpan<T>`

- **Filter `IQueryable<T>` Before Materializing:** Always apply `.Where(...)`, `.OrderBy(...)`, and `.Take(...)` on `IQueryable<T>` **before** calling `ToListAsync(ct)` so SQL runs on the database server, not in web-server RAM.
- **Avoid Multiple Enumeration & `.Count() > 0`:** Materialize deferred `IEnumerable<T>` sequences once (`ToList()` / `ToArray()`) when iterating more than once, and check non-emptiness with `.Any()` instead of `.Count() > 0`.
- **Zero-Allocation Hot-Path Slicing (`ReadOnlySpan<char>`):** Replace repeated `.Split()` / `.Substring()` allocations inside tight parsers with `ReadOnlySpan<char>`:

```csharp
public static bool TryExtractPrefix(ReadOnlySpan<char> token, out ReadOnlySpan<char> prefix)
{
    var dashIndex = token.IndexOf('-');
    if (dashIndex <= 0)
    {
        prefix = ReadOnlySpan<char>.Empty;
        return false;
    }
    prefix = token[..dashIndex];
    return true;
}
```

---

## 7. Async/Await, `CancellationToken`, `TimeProvider` & EF Core `AsNoTracking()` Projections

- **Async All the Way Down:** Return `Task` / `Task<T>` (never `async void` outside UI event handlers), **never** call `.Result` or `.Wait()` (thread-pool starvation and deadlocks), and propagate `CancellationToken cancellationToken` through every controller, service, HTTP, and EF Core call. Default to `Task<T>`; use `ValueTask<T>` only on benchmarked hot paths.
- **Testable Time (`TimeProvider`):** Inject `.NET 8+` `TimeProvider` (register `TimeProvider.System` in DI, `FakeTimeProvider` in tests) rather than calling `DateTime.UtcNow` directly inside business logic.
- **EF Core Read Hygiene:** Add `.AsNoTracking()` on read-only queries, project directly into `record` DTOs via `.Select(o => new OrderSummaryDto(o.Id, o.Total))` to eliminate over-fetching and N+1 lazy loads, and use safe interpolated `FromSql($"...")` (never unparameterized `FromSqlRaw`). Keep `DbContext` strictly scoped per request/unit-of-work.

---

## 8. DI Lifetimes, `IOptions<T>` Validation, `ProblemDetails`, Structured `ILogger` & xUnit

- **DI Lifetime Hygiene (Zero Captive Dependencies):** Align lifetimes (`Singleton` -> `Singleton` only; `Scoped` per HTTP request; `Transient` stateless lightweight), enable `ValidateScopes` + `ValidateOnBuild`, and create explicit scopes via `IServiceScopeFactory` inside `BackgroundService`. Never inject `IServiceProvider` into domain services (Service Locator anti-pattern).
- **Startup Options Validation & RFC 9457 `ProblemDetails`:** Bind and validate configuration at boot with `builder.Services.AddOptions<BillingOptions>().BindConfiguration("Billing").ValidateDataAnnotations().ValidateOnStart()`, return typed `Results.Created` / `ActionResult<T>`, and centralize error mapping via `AddProblemDetails()` + `IExceptionHandler`.
- **Structured `ILogger` & xUnit Testing:** Always pass message templates (`_logger.LogInformation("Created order {OrderId}", order.Id)`) or `[LoggerMessage]` source generators—**never** `$"..."` string interpolation inside log calls—and never log secrets or PII. Pair fast plain xUnit domain tests with `WebApplicationFactory<Program>` HTTP integration tests.
