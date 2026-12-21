---
title: ".NET Framework 4.x (4.5-4.8.1) Maintenance & Modernization to .NET 8/9+ Best Practices"
category: framework
tags:
  [
    framework,
    dotnet-framework,
    netfx,
    net48,
    csharp,
    netstandard,
    packages-config,
    ef6,
    edmx,
    wcf,
    windows-service,
    legacy-refactoring,
    backend,
  ]
summary: "Production .NET Framework 4.x (4.5-4.8.1) maintenance and modernization playbook grounded in official Microsoft Learn and .NET Engineering Blog guidance, covering SDK-style .csproj & PackageReference / netstandard2.0 multi-targeting, SynchronizationContext deadlocks (.ConfigureAwait(false)), HttpClient & ServicePointManager ConnectionLeaseTimeout, Microsoft.Extensions.* adoption, EF6 (.edmx) -> EF Core, WCF -> CoreWCF/gRPC, ServiceBase -> BackgroundService, and removing BinaryFormatter/AppDomains/CAS."
isCore: false
patterns:
  - patternName: "Non-SDK .csproj & packages.config -> SDK-Style Projects, PackageReference & netstandard2.0 Multi-Targeting"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "legacy non-SDK ToolsVersion csproj with packages.config and fragile bindingRedirect conflicts"
      - "sharing domain libraries between legacy .NET Framework 4.8 and modern .NET 8/9+ during migration"
      - "duplicating business logic across old .NET Framework and new .NET Core repositories instead of multi-targeting"
    whenToUse: "Convert packages.config to PackageReference first, upgrade legacy MSBuild ToolsVersion .csproj files to SDK-style (<Project Sdk='Microsoft.NET.Sdk'>) with Central Package Management, and extract shared domain libraries to netstandard2.0 or multi-target <TargetFrameworks>net48;net8.0</TargetFrameworks> with minimal #if NETFRAMEWORK guards."
    stopRule: "Never start porting a multi-project .NET Framework solution directly to net8.0 while projects still use packages.config and non-SDK .csproj files."
  - patternName: "SynchronizationContext Deadlock Prevention (.ConfigureAwait(false)) & ThreadPool Hygiene on .NET Framework"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "AspNetSynchronizationContext or WPF/WinForms SynchronizationContext deadlock calling .Result or .Wait()"
      - "shared .NET Standard or .NET Framework library awaiting tasks without .ConfigureAwait(false)"
      - "wrapping synchronous I/O in Task.Run inside classic ASP.NET wasting ThreadPool threads"
    whenToUse: "Keep async all the way down (zero .Result, .Wait(), or .GetAwaiter().GetResult() on request or UI threads), append .ConfigureAwait(false) on every await inside shared .NET Framework and .NET Standard 2.0 libraries, and return to the SynchronizationContext only at top-level UI or classic ASP.NET HttpContext boundaries."
    stopRule: "Never call .Result or .Wait() on an async method inside classic ASP.NET, WPF, or WinForms—captured SynchronizationContext continuations will deadlock."
  - patternName: "Networking & Socket/DNS Hygiene on .NET Framework: IHttpClientFactory or Singleton HttpClient + ConnectionLeaseTimeout"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "creating new HttpClient() per call on .NET Framework exhausting ephemeral TIME_WAIT sockets"
      - "static HttpClient on .NET Framework holding stale DNS entries indefinitely due to ConnectionLeaseTimeout -1"
      - "hardcoding legacy SecurityProtocolType.Tls or Ssl3 breaking TLS 1.2/1.3 compliance on .NET Framework"
    whenToUse: "On .NET Framework 4.7.2/4.8 adopt Microsoft.Extensions.Http (IHttpClientFactory) for pooled handlers, or pair a singleton HttpClient with ServicePointManager.FindServicePoint(uri).ConnectionLeaseTimeout = 60_000 to refresh DNS, and let .NET Framework 4.7+ negotiate OS-default TLS 1.2/1.3."
    stopRule: "Never dispose new HttpClient() per request or run a singleton HttpClient on .NET Framework without bounded ConnectionLeaseTimeout or IHttpClientFactory."
  - patternName: "Adopting Microsoft.Extensions.* (DI, Configuration, Options, Logging, Caching) Inside .NET Framework 4.7.2/4.8"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "scattered ConfigurationManager.AppSettings or ConnectionStrings lookups across App.config and Web.config"
      - "static Unity Ninject Autofac ServiceLocator calls or static log4net/Trace coupling in .NET Framework"
      - "direct System.Runtime.Caching.MemoryCache or HttpRuntime.Cache dependency blocking .NET 8 porting"
    whenToUse: "Adopt .NET Standard 2.0-compatible Microsoft.Extensions.DependencyInjection, Microsoft.Extensions.Configuration, IOptions<T>, ILogger<T>, and IMemoryCache while the host still runs on .NET Framework 4.7.2/4.8 so domain and application layers port to .NET 8/9+ with zero code rewrites."
    stopRule: "Never inject ConfigurationManager or HttpRuntime.Cache directly into domain/service classes—depend on IOptions<T> and IMemoryCache abstractions."
  - patternName: "Entity Framework 6 (.edmx / ObjectContext / DbContext) & Legacy DataSet/DataTable -> EF Core / Dapper Migration"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "porting Entity Framework 6 .edmx visual designer model ObjectContext or EntitySQL to EF Core"
      - "legacy EntityConnectionStringBuilder metadata res://*/Model.csdl connection string failing in EF Core"
      - "returning untyped ADO.NET DataTable or DataSet from repositories or using deprecated System.Data.SqlClient"
    whenToUse: "Decouple runtime migration from ORM migration (EF6 6.3+ can run temporarily on .NET 8 while you replace .edmx), reverse-engineer schemas into Code-First POCO + Fluent API via dotnet ef dbcontext scaffold (or EF Core Power Tools), migrate System.Data.SqlClient to Microsoft.Data.SqlClient, and replace DataTable/DataSet returns with typed record DTOs via EF Core or Dapper."
    stopRule: "Never attempt to load .edmx files, ObjectContext, or EntitySQL in EF Core—scaffold clean Code-First DbContext models and verify query/tracking differences with integration tests."
  - patternName: "WCF (.svc), ASMX (.asmx) & .NET Remoting Modernization -> CoreWCF, ASP.NET Core gRPC, or OpenAPI HTTP"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "migrating legacy WCF System.ServiceModel.ServiceHost .svc SOAP service to .NET 8/9+"
      - "maintaining deprecated ASMX .asmx Web Services or unsupported .NET Remoting MarshalByRefObject"
      - "calling external SOAP WCF endpoints from modernized .NET 8 libraries without Anti-Corruption Layer"
    whenToUse: "Use CoreWCF on ASP.NET Core when external clients require existing SOAP/[ServiceContract] wire compatibility, migrate internal high-throughput RPC/streaming services to ASP.NET Core gRPC, convert ASMX/WebHttpBinding endpoints to Minimal APIs/Controllers with OpenAPI, and wrap outbound WCF clients (System.ServiceModel.Http) behind domain interfaces."
    stopRule: "Never build new services on WCF, ASMX, or .NET Remoting—use gRPC for internal contracts, REST/OpenAPI for external HTTP, and CoreWCF strictly for backward-compatible SOAP cutover."
  - patternName: "Windows Services (ServiceBase), Desktop (WinForms/WPF) & Windows-Only API Decoupling (Windows Compatibility Pack)"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "legacy Windows Service inheriting System.ServiceProcess.ServiceBase with OnStart Timer threads"
      - "Windows-only Registry EventLog WMI DirectoryServices or System.Drawing GDI+ failing on Linux containers"
      - "porting WinForms or WPF desktop app from .NET Framework 4.8 to net8.0-windows"
    whenToUse: "Replace ServiceBase with Generic Host BackgroundService (ExecuteAsync(CancellationToken)) + Microsoft.Extensions.Hosting.WindowsServices (.UseWindowsService()), isolate Windows-only APIs behind domain ports, use Microsoft.Windows.Compatibility only on Windows-targeted hosts (net8.0-windows), and replace System.Drawing on Linux servers with ImageSharp or SkiaSharp."
    stopRule: "Never run System.Drawing.Common on Linux containers (unsupported since .NET 6/7) or block ServiceBase.OnStart with long synchronous loops."
  - patternName: "Eliminating Removed & Unsafe .NET Framework Runtime Features (BinaryFormatter, AppDomains, CAS & Assembly Binding Redirects)"
    classification: ".NET Framework Idiom"
    problemSignals:
      - "BinaryFormatter SoapFormatter or NetDataContractSerializer SYSLIB0011 deserialization RCE vulnerability"
      - "calling AppDomain.CreateDomain throwing PlatformNotSupportedException on modern .NET"
      - "legacy Code Access Security CAS PrincipalPermission attributes or GAC-installed assembly dependencies"
      - "bloated App.config Web.config assemblyBinding bindingRedirect blocks causing FileLoadException"
    whenToUse: "Audit and remove BinaryFormatter (replace with System.Text.Json, MessagePack, or Protobuf), replace secondary AppDomain isolation with separate processes/containers or AssemblyLoadContext for plugins, replace CAS with OS/container boundaries and explicit policy authorization, and remove manual bindingRedirect / GAC dependencies via SDK-style PackageReference."
    stopRule: "Never re-enable BinaryFormatter in .NET 8/9+ (CWE-502 remote code execution risk, removed in .NET 9) and never depend on GAC-only DLLs in modernized deployments."
---

# .NET Framework 4.x (4.5-4.8.1) Maintenance & Modernization to .NET 8/9+ Best Practices

Grounded in official **Microsoft Learn** porting documentation and **Microsoft .NET Engineering Blog** guidance. Use this playbook alongside `asp-aspnet-best-practices` (for the web layer) and `csharp-dotnet-best-practices` (for modern C#/.NET 8/9+ idioms) whenever maintaining or incrementally refactoring legacy `.NET Framework 4.x` solutions.

---

## 1. SDK-Style Projects, `PackageReference` & `netstandard2.0` / Multi-Targeting

Legacy `.NET Framework` solutions fail migrations early when teams attempt to switch directly to `net8.0` while still carrying verbose `ToolsVersion="15.0"` `.csproj` files, `packages.config`, and fragile `<bindingRedirect>` blocks.

**Recommended 3-Step Project Modernization Sequence:**

1. **Upgrade to `.NET Framework 4.7.2` or `4.8` first** so your libraries gain full `.NET Standard 2.0` support without extra shim packages.
2. **Migrate `packages.config` -> `PackageReference` and convert to SDK-style `.csproj`:** SDK-style projects (`<Project Sdk="Microsoft.NET.Sdk">`) eliminate explicit `<Compile Include="..." />` lists, `Properties/AssemblyInfo.cs` boilerplate, and most `<bindingRedirect>` headaches (and pair cleanly with Central Package Management via `Directory.Packages.props`).
3. **Share code via `netstandard2.0` or Multi-Targeting (`<TargetFrameworks>net48;net8.0</TargetFrameworks>`):** Extract business logic into SDK-style class libraries that compile for **both** `.NET Framework 4.8` and `.NET 8/9+` simultaneously during incremental migration, isolating platform-only calls behind minimal `#if NETFRAMEWORK` blocks.

**Before (Legacy Non-SDK `.csproj` + `packages.config`):**

```xml
<Project ToolsVersion="15.0" xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
  <PropertyGroup>
    <TargetFrameworkVersion>v4.7.2</TargetFrameworkVersion>
  </PropertyGroup>
  <ItemGroup>
    <Reference Include="Newtonsoft.Json, Version=13.0.0.0, Culture=neutral, PublicKeyToken=30ad4fe6b2a6aeed">
      <HintPath>..\packages\Newtonsoft.Json.13.0.3\lib\net45\Newtonsoft.Json.dll</HintPath>
    </Reference>
    <Compile Include="Domain\OrderCalculator.cs" />
  </ItemGroup>
</Project>
```

**After (SDK-Style Multi-Targeted `.csproj` with `PackageReference`):**

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFrameworks>net48;net8.0</TargetFrameworks>
    <LangVersion>latest</LangVersion>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.Extensions.Logging.Abstractions" Version="8.0.2" />
  </ItemGroup>
</Project>
```

---

## 2. `SynchronizationContext` Deadlocks (`.ConfigureAwait(false)`) & Async ThreadPool Rules

One of the sharpest behavioral differences between `.NET Framework 4.x` and `.NET 8/9+` ASP.NET Core is **`SynchronizationContext`**:

- **Why `.NET Framework` deadlocks where ASP.NET Core does not:** Classic ASP.NET (`AspNetSynchronizationContext`), WPF (`DispatcherSynchronizationContext`), and WinForms (`WindowsFormsSynchronizationContext`) capture a single-threaded context on `await`. If any caller blocks synchronously via `.Result`, `.Wait()`, or `.GetAwaiter().GetResult()`, the continuation waits for the blocked context thread—causing an immediate deadlock.
- **Library vs App Rule (Stephen Toub's `ConfigureAwait` FAQ):**
  - **Shared / `.NET Standard 2.0` / `.NET Framework` library code:** Append `.ConfigureAwait(false)` on **every** `await` so continuations resume on ThreadPool threads without capturing or deadlocking on a caller's UI/ASP.NET context.
  - **Top-level UI / classic ASP.NET Controller code:** Omit `ConfigureAwait(false)` only where the continuation genuinely needs `HttpContext.Current` or UI controls—and keep async all the way up to `async Task<ActionResult>` or UI `async void` event handlers.
- **Never fake async with `Task.Run(...)` inside IIS/ASP.NET:** Offloading blocking I/O to `Task.Run` only steals another ThreadPool thread without improving throughput.

```csharp
public async Task<InvoiceSummary> LoadSummaryAsync(
    string invoiceId,
    CancellationToken cancellationToken)
{
    var raw = await _repository
        .FindByIdAsync(invoiceId, cancellationToken)
        .ConfigureAwait(false);
    return InvoiceSummary.From(raw);
}
```

---

## 3. `HttpClient`, `ServicePointManager.ConnectionLeaseTimeout` & TLS Hygiene

On `.NET Framework 4.x`, `HttpClient` wraps `HttpWebRequest` and `ServicePointManager` (unlike `.NET 8/9+`'s `SocketsHttpHandler`), creating two classic production traps:

- **Trap 1 — `new HttpClient()` per request:** Exhausts ephemeral TCP ports in `TIME_WAIT` under load.
- **Trap 2 — Naive `static readonly HttpClient`:** `ServicePoint.ConnectionLeaseTimeout` defaults to `-1` (infinite), so pooled connections **never** pick up DNS/load-balancer IP changes until IIS recycles.
- **Modern Fix on `.NET Framework 4.7.2/4.8`:** Install `Microsoft.Extensions.Http` and register typed clients via `IHttpClientFactory` (automatically rotates handlers every 2 minutes). If you cannot introduce `IHttpClientFactory` yet, use a singleton `HttpClient` and set `ConnectionLeaseTimeout` explicitly:

```csharp
var baseUri = new Uri("https://billing.internal.example/");
ServicePointManager.FindServicePoint(baseUri).ConnectionLeaseTimeout = 60_000;
```

- **TLS Hygiene:** Never hardcode `ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls;` (TLS 1.0) or `Ssl3`. On `.NET Framework 4.7+` targeting `4.7.2`/`4.8`, leave the OS default (`SecurityProtocolType.SystemDefault`) enabled so Windows negotiates TLS 1.2/1.3 automatically.

---

## 4. Bridging Configuration, DI, Logging & Caching via `Microsoft.Extensions.*` on `.NET Framework 4.7.2/4.8`

You do **not** have to wait until the `.NET 8/9+` cutover to adopt modern .NET abstractions. `Microsoft.Extensions.*` packages target `netstandard2.0` and run natively on `.NET Framework 4.7.2/4.8`:

| Legacy `.NET Framework` API                      | Target Abstraction (Usable Today on `net48` & `net8.0`)                 |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| `ConfigurationManager.AppSettings["Key"]`        | `IConfiguration` + `IOptions<T>` (`Microsoft.Extensions.Options`)       |
| Static `Unity` / `Ninject` / `Autofac` locator   | Constructor injection via `Microsoft.Extensions.DependencyInjection`    |
| `Trace.TraceError` / static `log4net.LogManager` | `ILogger<T>` (`Microsoft.Extensions.Logging.Abstractions`)              |
| `System.Runtime.Caching` / `HttpRuntime.Cache`   | `IMemoryCache` / `IDistributedCache` (`Microsoft.Extensions.Caching.*`) |
| `new HttpClient()` / `WebClient`                 | `IHttpClientFactory` (`Microsoft.Extensions.Http`)                      |

Refactored domain services that depend only on `IOptions<T>`, `ILogger<T>`, `IMemoryCache`, and `IHttpClientFactory` compile and run identically on `.NET Framework 4.8` today and on `.NET 8/9+` tomorrow.

---

## 5. Entity Framework 6 (`.edmx` / `ObjectContext`) & ADO.NET `DataTable` -> EF Core / Dapper Porting

Per Microsoft Learn's EF6-to-EF Core porting guide, **EF Core does not support `.edmx` XML designers, `ObjectContext`, `EntitySQL`, or `res://*/Model.csdl|ssdl|msdl` metadata connection strings**, and EF Core only targets modern `.NET` (not `.NET Framework`).

**Low-Risk Incremental Porting Strategy:**

1. **Decouple runtime upgrade from ORM upgrade:** Entity Framework **6.3 / 6.4+** runs on `.NET 8`! You can upgrade a project's runtime to `net8.0` while temporarily keeping EF6, then port EF6 -> EF Core in a separate, isolated milestone.
2. **Replace `ObjectContext` and `DataTable`/`DataSet` first:** Refactor `ObjectContext` calls to `DbContext`, and stop returning untyped `DataTable` / `DataSet` across repository boundaries (project into strongly typed `record` DTOs using EF Core or Dapper).
3. **Scaffold Code-First EF Core from the existing database:** Delete `.edmx` and `.tt` T4 templates only after scaffolding clean entity + Fluent API classes via `dotnet ef dbcontext scaffold` (CLI) or `Scaffold-DbContext` (Visual Studio Package Manager Console) and switching `System.Data.SqlClient` (deprecated) to `Microsoft.Data.SqlClient`.
4. **Audit behavioral differences with integration tests:** Verify lazy-loading defaults (EF Core disables lazy loading by default—prefer `.Select(...)` DTO projections or explicit `.Include(...)`), client vs server LINQ evaluation, and `DbContextOptions` DI registration.

```powershell
dotnet ef dbcontext scaffold "Server=.;Database=Billing;Trusted_Connection=True;TrustServerCertificate=True;" Microsoft.EntityFrameworkCore.SqlServer --output-dir Infrastructure/Persistence/Entities --context-dir Infrastructure/Persistence --context BillingDbContext --no-onconfiguring
```

---

## 6. WCF (`.svc`), ASMX (`.asmx`) & `.NET Remoting` -> CoreWCF, gRPC & Minimal APIs

Server-side WCF (`System.ServiceModel.ServiceHost`), ASMX (`.asmx`), and `.NET Remoting` do not exist in modern `.NET`. Choose the target by consumer constraints:

| Legacy Service Type                                  | Modern `.NET 8/9+` Replacement                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| WCF `.svc` with external SOAP / `BasicHttp` clients  | **CoreWCF** (`CoreWCF.Http` / `CoreWCF.NetTcp`) hosted on ASP.NET Core Kestrel              |
| Internal high-throughput WCF (`NetTcp` / duplex)     | **ASP.NET Core gRPC** (`.proto` contracts over HTTP/2)                                      |
| Legacy ASMX `.asmx` or WCF `WebHttpBinding` JSON/XML | **ASP.NET Core Minimal APIs / Controllers** with OpenAPI & RFC 9457 `ProblemDetails`        |
| `.NET Remoting` (`MarshalByRefObject`)               | **gRPC**, `System.IO.Pipes`, `MemoryMappedFile`, or `StreamJsonRpc`                         |
| Outbound WCF SOAP client calls                       | `.NET Standard` `System.ServiceModel.Http` client wrapped behind a domain gateway interface |

```csharp
var builder = WebApplication.CreateBuilder(args);
builder.Host.UseWindowsService();
builder.Services.AddServiceModelServices();

var app = builder.Build();
app.UseServiceModel(serviceBuilder =>
{
    serviceBuilder.AddService<OrderSoapService>();
    serviceBuilder.AddServiceEndpoint<OrderSoapService, IOrderSoapContract>(
        new CoreWCF.BasicHttpBinding(),
        "/OrderService.svc");
});

app.Run();
```

---

## 7. Windows Services (`ServiceBase`), Desktop (WinForms/WPF) & Windows Compatibility Pack

- **Windows Services (`ServiceBase` -> `BackgroundService` + Generic Host):** Legacy `ServiceBase` overrides `OnStart`/`OnStop` and spawns manual `System.Timers.Timer` threads. Refactor to a `BackgroundService` (`ExecuteAsync(CancellationToken)`) hosted with `Microsoft.Extensions.Hosting.WindowsServices` (`builder.Host.UseWindowsService()`). The same binary runs interactively in a console, as a Windows Service (`sc.exe create`), or on Linux containers (`UseSystemd()`).
- **Windows-Only APIs & `Microsoft.Windows.Compatibility`:** Wrap `Microsoft.Win32.Registry`, `EventLog`, WMI, `System.DirectoryServices` (Active Directory), and COM/PInvoke behind domain interfaces. For workloads that intentionally stay on Windows (including WinForms/WPF desktop apps upgraded to `net8.0-windows`), install `Microsoft.Windows.Compatibility` as a bridge.
- **Ban `System.Drawing.Common` on Linux servers:** GDI+ `System.Drawing.Common` throws `PlatformNotSupportedException` on non-Windows OSes since `.NET 6/7`—replace server-side image/PDF generation with **SixLabors.ImageSharp**, **SkiaSharp**, or **QuestPDF**.

```csharp
public sealed class InvoiceSyncWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<InvoiceSyncWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var processor = scope.ServiceProvider.GetRequiredService<IInvoiceSyncService>();
            await processor.SyncPendingAsync(stoppingToken);
            logger.LogInformation("Completed scheduled invoice sync cycle");
        }
    }
}
```

---

## 8. Removed & Dangerous Runtime Features: `BinaryFormatter`, `AppDomains`, CAS & Binding Redirects

Audit and remove these four hard blockers before switching the host TFM to `net8.0`/`net9.0`:

| Removed `.NET Framework` Feature                      | Failure Mode on Modern `.NET`                         | Safe Replacement                                                             |
| ----------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| `BinaryFormatter` / `SoapFormatter` / `LosFormatter`  | CWE-502 RCE; `SYSLIB0011` error & removed in `.NET 9` | `System.Text.Json`, MessagePack, or Protocol Buffers with explicit DTO types |
| `AppDomain.CreateDomain(...)`                         | Throws `PlatformNotSupportedException`                | Process/container isolation, or `AssemblyLoadContext` for plugin loading     |
| Code Access Security (`CAS`, `[PrincipalPermission]`) | Ignored or throws `PlatformNotSupportedException`     | OS/container user isolation + explicit ASP.NET Core / claims policy checks   |
| Manual `<bindingRedirect>` & GAC-installed DLLs       | `FileLoadException` / missing machine-wide DLLs       | SDK-style `PackageReference` + self-contained or NuGet-restored dependencies |

---

## 9. Official Reference Sources

- **Microsoft Learn — Porting from .NET Framework to .NET:** `https://learn.microsoft.com/en-us/dotnet/core/porting/`
- **Microsoft Learn — Migrate from `packages.config` to `PackageReference`:** `https://learn.microsoft.com/en-us/nuget/consume-packages/migrate-packages-config-to-package-reference`
- **Microsoft Learn — `.NET Standard` & Target Frameworks (Multi-Targeting):** `https://learn.microsoft.com/en-us/dotnet/standard/net-standard`
- **Microsoft Learn — `.NET Framework` Technologies Unavailable on .NET:** `https://learn.microsoft.com/en-us/dotnet/core/porting/net-framework-tech-unavailable`
- **Microsoft Learn — `BinaryFormatter` Migration & Security Guide (`SYSLIB0011`):** `https://learn.microsoft.com/en-us/dotnet/standard/serialization/binaryformatter-migration-guide`
- **Microsoft Learn — Windows Compatibility Pack (`Microsoft.Windows.Compatibility`):** `https://learn.microsoft.com/en-us/dotnet/core/porting/windows-compat-pack`
- **Microsoft Learn — Porting from EF6 to EF Core & EDMX Scaffolding:** `https://learn.microsoft.com/en-us/ef/efcore-and-ef6/porting/port-edmx`
- **Microsoft Learn — `HttpClient` Guidelines & `ServicePoint.ConnectionLeaseTimeout`:** `https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines`
- **Microsoft Learn — Create Windows Services using `BackgroundService`:** `https://learn.microsoft.com/en-us/dotnet/core/extensions/windows-service`
- **Microsoft Learn — Incremental ASP.NET to ASP.NET Core Migration (`SystemWebAdapters` & YARP):** `https://learn.microsoft.com/en-us/aspnet/core/migration/inc/overview`
- **Microsoft .NET Blog — Stephen Toub's `ConfigureAwait` FAQ:** `https://devblogs.microsoft.com/dotnet/configureawait-faq/`
- **CoreWCF Official Repository (Microsoft-Supported WCF Port to Modern .NET):** `https://github.com/CoreWCF/CoreWCF`
