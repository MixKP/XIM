---
title: "MVC & Presentation Architectural Patterns (MVC, MVT, MVP, MVVM, Action-Domain-Responder & Clean Boundary Integration)"
category: architecture
tags:
  [
    architecture,
    mvc,
    mvp,
    mvvm,
    mvt,
    presentation-patterns,
    viewmodel,
    action-domain-responder,
    thin-controller,
    hexagonal,
    mvi,
    mvu,
    mvvm-c,
    viper,
    clean-swift,
    bloc,
    bff,
  ]
summary: "Canonical playbook for Presentation & Web Delivery patterns (MVC, MVT, MVP, MVVM, Action-Domain-Responder, Unidirectional Component/Server-Component flow) showing how they compose inside Layered, Hexagonal, Clean, and Modular Monolith system architectures without Fat-Controller or God-Model slop."
isCore: false
patterns:
  - patternName: "System Architecture vs Presentation Patterns (Macro vs Edge Scope Boundary)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "confusing mvc presentation pattern with whole-system clean or hexagonal architecture",
        "treating mvc folders as complete system architecture without domain or service layer",
        "unsure whether mvc conflicts with layered hexagonal clean or modular monolith",
      ]
    whenToUse: "Separate Macro System Architecture (`architectural-styles`: Layered, Hexagonal, Clean/Onion, Modular Monolith, Vertical Slice) from outer Presentation/Delivery Patterns (`MVC`, `MVT`, `MVP`, `MVVM`, `Action-Domain-Responder`). Treat MVC/MVT/Action-Domain-Responder as the outer **Presentation Layer** in N-Tier or a **Driving Adapter** in Hexagonal/Clean Architecture."
    stopRule: "Never force a whole backend domain into three top-level `models/`, `views/`, `controllers/` folders when business workflows, integrations, and policies require explicit Domain/Application boundaries."
  - patternName: "Classic GUI MVC vs Server-Side Web MVC & Thin-Controller Service Boundary"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "fat controller mixing sql queries external http calls and business rules",
        "god activerecord model owning mailers webhooks and multi-aggregate transactions",
        "classic smalltalk observer gui mvc vs stateless http request response web mvc",
      ]
    whenToUse: "In stateless HTTP Web MVC (Rails, Laravel, Spring Web MVC, ASP.NET Core MVC, Express), keep Controllers thin—only parsing/validating HTTP inputs, calling an Application Service / Use Case, and returning a rendered View or DTO response—while keeping ORM models focused on persistence mapping rather than cross-domain workflows."
    stopRule: "Never place raw SQL joins, payment SDK calls, email dispatching, or multi-step invariants directly inside a Controller action or ORM lifecycle hook (`before_save` / `after_create`)."
  - patternName: "Model-View-Template (MVT) & Server-Rendered Page-Model Patterns (Django / Razor Pages)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "business logic or n+1 orm queries hidden inside server html template",
        "django mvt view or razor page-model mutating database directly without service layer",
        "leaking raw orm queryset or mutable model methods into html template context",
      ]
    whenToUse: "In framework-routed **MVT** (Django) and route-scoped **PageModel** (ASP.NET Core Razor Pages), let the framework router act as the Controller, keep Views/PageModels thin by delegating mutations to explicit domain services, and pass pre-fetched, read-only display context to auto-escaped Templates."
    stopRule: "Never trigger lazy-loaded ORM queries inside template loops or bypass auto-escaping (`|safe`, `Html.Raw`) on untrusted user strings."
  - patternName: "Model-View-Presenter (MVP / Passive View) for Deterministic UI Unit Testing"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "untestable imperative gui form or desktop screen with branching logic inside view code-behind",
        "need deterministic headless unit tests for presenter without launching ui runtime",
        "passive view vs supervising controller mvp separation",
      ]
    whenToUse: "Apply **MVP (Passive View)** in imperative UI toolkits (WinForms, legacy desktop/mobile views, terminal or Canvas shells) by placing a minimal View interface at the UI boundary so a pure **Presenter** handles every presentation branch and can be unit-tested in milliseconds with an in-memory Fake View."
    stopRule: "Do not wrap modern declarative reactive UI frameworks (React, Vue, Svelte, SwiftUI, Jetpack Compose) in ceremonial imperative MVP `View` interfaces—use reactive state and ViewModels/hooks instead."
  - patternName: "Model-View-ViewModel (MVVM) & Reactive State Binding"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "massive viewmodel holding direct ui view reference or widget imports",
        "two-way data binding cycle storm between viewmodel properties and ui inputs",
        "viewmodel executing raw http fetch or sql queries directly instead of domain use cases",
      ]
    whenToUse: "Use **MVVM** in declarative data-binding ecosystems (WPF, SwiftUI `@Observable`, Jetpack Compose `ViewModel` + `StateFlow`, Vue Composables, Angular Signals): expose immutable UI state streams and intent commands from the `ViewModel`, keep zero `View`/DOM/widget imports inside the `ViewModel`, and inject Domain Use Cases or Repositories for I/O."
    stopRule: "Never let a `ViewModel` import UI widget types or become a 1,000-line God class—split screen-level state by feature and move business policy into pure Domain services."
  - patternName: "Action-Domain-Responder (ADR Pattern) for Single-Action HTTP / JSON APIs"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "bloated 15-method rest controller class mixing domain calls and http status serialization",
        "json api controller repeating try catch status code mapping and problem details formatting",
        "action-domain-responder single-action http endpoint refinement of web mvc",
      ]
    whenToUse: "For HTTP/JSON APIs where HTML Views no longer exist, refine Web MVC into **Action-Domain-Responder** (Paul M. Jones): write one focused **Action** per route (`PlaceOrderAction`), delegate core policy to the **Domain** (`UseCase` returning a typed Discriminated Union), and centralize HTTP status codes, headers, DTO serialization, and RFC 9457 `ProblemDetails` in a **Responder**."
    stopRule: "Do not create separate Responder classes for every trivial endpoint when a shared HTTP Responder or framework exception filter already maps Domain outcomes uniformly."
  - patternName: "Unidirectional Component Data Flow & Hybrid Server/Client Component Split"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "bidirectional client-side mvc cascading mutations hard to trace state bugs",
        "copying server api responses into redundant global client store instead of server cache",
        "mixing server-only data fetching with interactive client-only ui state",
      ]
    whenToUse: "In modern browser apps, favor **Unidirectional Data Flow** (`State -> View -> Action/Event -> Reducer/Store -> State`) over cyclic two-way client MVC, and strictly separate **Server Cache / Loader State** (React Server Components, Next.js/Nuxt/Remix loaders, TanStack Query) from **Ephemeral Local UI State** (open modals, form drafts, active tabs)."
    stopRule: "Never mirror server-owned database entities into a manual global client store when server loaders or a query cache already own freshness, deduplication, and invalidation."
  - patternName: "Incremental Strangler Refactoring from Fat-MVC to Clean / Hexagonal or Modular Monolith"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "legacy mvc codebase outgrowing models views controllers folders past 30 files",
        "refactoring fat controller mvc monolith into clean hexagonal or modular monolith safely",
        "tightly coupled orm models preventing fast unit testing in mvc app",
      ]
    whenToUse: "Evolve an overgrown MVC codebase incrementally without a risky rewrite: lock routes with HTTP characterization tests, extract edge request validation, move business workflows from Fat Controllers and ORM hooks into pure Use Cases, introduce Repository Ports so Controllers become thin **Hexagonal Driving Adapters**, and regroup into `modules/<feature>/` (**Modular Monolith**) once multi-domain files exceed ~25–30."
    stopRule: "Never freeze product delivery for a big-bang rewrite from MVC to Clean Architecture—extract one vertical slice or high-churn controller at a time while keeping tests green."
  - patternName: "Enterprise Mobile Native Presentation (Swift MVVM-C, VIPER / Clean Swift VIP & Kotlin MVI)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "ios massive view controller navigation deep link modularization mvvm-c coordinator",
        "enterprise banking ios viper clean swift vip strict interactor presenter router boundary",
        "android kotlin mvi model view intent single immutable uistate conflicting loading error flags",
      ]
    whenToUse: "In large multi-squad mobile apps (banking, telecom, super apps), standardize iOS on **MVVM-C (MVVM + Coordinator/Router)** for decoupled deep-linking and module navigation—or **VIPER / Clean Swift (VIP)** / **TCA** when strict unidirectional role isolation is mandated—and standardize Android Kotlin (`Jetpack Compose` + `Coroutines` + `Hilt`) on **MVVM** with `StateFlow` or **MVI (Model-View-Intent)** enforcing a single immutable `UiState` (Single Source of Truth) per screen."
    stopRule: "Never place navigation/routing calls or UIKit/Compose widget imports inside a `ViewModel`, `Interactor`, or `Presenter`, and do not inflict 5-file VIPER boilerplate on simple CRUD screens where MVVM-C suffices."
  - patternName: "Cross-Platform & TUI Event-Driven State Machines (Flutter BLoC, Riverpod & Terminal MVU)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "flutter enterprise team standardization bloc business logic component event in state out",
        "dart flutter_bloc riverpod audit logging deterministic ui state transitions",
        "interactive terminal tui mvu model view update elm architecture state loop",
      ]
    whenToUse: "In multi-team Dart/Flutter apps, enforce **BLoC (`flutter_bloc`)** (or typed **Riverpod** notifiers) so every user action enters as an explicit `Event` and exits as an immutable `State`—guaranteeing uniform code across dozens of engineers, deterministic production event logging, and fast headless unit tests—and apply the same **MVU (Model-View-Update / Elm Architecture)** loop (`State -> Update(Msg) -> View(State)`) in interactive TUIs (Bubble Tea, Ratatui, Ink)."
    stopRule: "Never mutate widget state or call repositories directly from Flutter widgets, and avoid full BLoC event-class ceremony for trivial local ephemeral toggles (e.g., password visibility) that belong in local widget state."
  - patternName: "Enterprise Frontend Standardization (React Custom-Hook ViewModels vs Angular Component-Service MVVM)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "enterprise react micro-frontend inconsistent state mixing api fetch and jsx presentation",
        "react custom hook viewmodel container presentational tanstack query redux toolkit zustand",
        "enterprise angular back-office banking component template di service signals rxjs",
      ]
    whenToUse: "Standardize enterprise TypeScript frontends by ecosystem: in **React / Next.js** (customer-facing web, e-commerce, micro-frontends), separate pure presentational components from screen logic encapsulated in **Custom-Hook ViewModels**, delegate server cache/synchronization to **TanStack Query / RSC**, and reserve **Redux Toolkit / Zustand** strictly for cross-feature client state; in **Angular** (banking/back-office), use built-in **Component-Service MVVM** with DI services and **Signals / RxJS** streams."
    stopRule: "Never fetch REST/GraphQL data inside `useEffect` into a manual Redux/Zustand store when a server-state cache owns staleness and deduplication, and never couple presentational UI components directly to global store selectors."
  - patternName: "Decoupled API Presentation & Backend-for-Frontend (BFF, DTO Mapping & CQRS Endpoints)"
    classification: Presentation & Web Pattern
    problemSignals:
      [
        "enterprise backend api presentation layer spring boot aspnet core mediatr cqrs dto mapstruct",
        "mobile web clients overfetching chatting with multiple microservices needing bff backend for frontend",
        "leaking internal persistence entities or microservice schemas directly to web mobile clients",
      ]
    whenToUse: "When enterprise frontends and mobile apps decouple from backends (Java Spring Boot/WebFlux, C# ASP.NET Core + MediatR CQRS, Go Gin/Echo, Python FastAPI/DRF, Node.js NestJS), treat Controllers/Handlers + explicit **Request/Response DTO Mappers** (e.g., MapStruct, Pydantic, Zod) as a pure **API Presentation Layer**, and introduce a client-tailored **BFF (Backend for Frontend)** (REST or GraphQL) whenever Web, iOS, and Android require distinct payload aggregation across multiple downstream services."
    stopRule: "Never embed core domain invariants inside a BFF—keep BFFs restricted to client-specific aggregation, payload shaping, and edge auth translation, and avoid building a separate BFF when a single general API serves one uniform client cleanly."
---

# MVC & Presentation Architectural Patterns

Presentation patterns (`MVC`, `MVT`, `MVP`, `MVVM`, `Action-Domain-Responder`, and Unidirectional Component Flow) organize the **outer user-interface and HTTP delivery edge**—they complement rather than replace Macro System Architectures (`architectural-styles`).

## 1. System Architecture vs Presentation Patterns (Macro vs Edge Scope Boundary)

A common source of architectural drift is treating **MVC** as a complete system architecture. In canonical software engineering (Martin Fowler, Robert C. Martin, Richards & Ford), system topology and presentation delivery operate at **two distinct layers**:

| Scope                                    | Canonical Patterns                                                                      | Primary Responsibility                                                                         |
| :--------------------------------------- | :-------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- |
| **Macro System Architecture**            | `Layered (N-Tier)`, `Hexagonal`, `Clean / Onion`, `Modular Monolith`, `Vertical Slice`  | Business boundaries, domain invariants, dependency direction, persistence & external I/O ports |
| **Presentation / Delivery Edge Pattern** | `MVC`, `MVT`, `MVP (Passive View)`, `MVVM`, `Action-Domain-Responder`, `Unidirectional` | Parsing UI/HTTP input, coordinating presentation state, and rendering HTML/JSON/Native Views   |

- **Inside Layered (N-Tier):** MVC sits in the top **Presentation Layer** and calls downward into a **Service Layer** -> **Persistence / Repository Layer**.
- **Inside Hexagonal / Clean Architecture:** An MVC `Controller` + `View` (or `Responder`) is simply one **Driving Adapter** on the outside edge—identical in role to a CLI Command, gRPC Handler, or MCP Tool—invoking inward Domain Ports / Use Cases.

## 2. Classic GUI MVC vs Server-Side Web MVC & Thin-Controller Service Boundary

- **Classic GUI MVC (Trygve Reenskaug, Smalltalk-79):** Stateful in-memory `Model` notifies observing `View`s directly via the Observer pattern when state changes; `Controller` translates mouse/keyboard events into `Model` mutations.
- **Server-Side Web MVC (Model 2 — Rails, Laravel, Spring Web MVC, ASP.NET Core MVC, Express):** Stateless HTTP request/response cycle where the `Controller` receives the request, invokes application logic, and selects a `View` (HTML template) or serializer (JSON).
- **Thin Controller + Explicit Service Layer Blueprint:**

```text
src/
├── controllers/     # Thin HTTP edge: parse/validate request -> call service -> map response
├── views/           # Auto-escaped HTML templates or DTO response serializers (zero DB calls)
├── services/        # Application Use Cases & transaction boundaries (framework-agnostic)
├── domain/          # Pure business rules, value objects, and invariants (zero ORM/HTTP imports)
└── repositories/    # Persistence adapters / ORM queries (no HTTP or email side effects)
```

- **Eliminate Fat Controllers & God ActiveRecord Models:** Keep Controllers under ~30–50 lines per action with zero raw SQL, zero direct external SDK calls, and zero multi-step business policy. Never hide emails, webhooks, or cross-aggregate mutations inside ORM lifecycle callbacks (`before_save`, `after_create`).

## 3. Model-View-Template (MVT) & Server-Rendered Page-Model Patterns (Django / Razor Pages)

- **MVT (Django):** The framework URL dispatcher acts as the **Controller**; the Python **View** acts as a thin request coordinator calling a domain service; the **Template** renders read-only, auto-escaped HTML.
- **Page-Model (ASP.NET Core Razor Pages):** Co-locates a route's `.cshtml` template with a single focused `PageModel` (`OnGetAsync`, `OnPostAsync`) instead of scattering unrelated actions across giant MVC controllers.
- **Template Hygiene:** Eager-load all required relations before rendering (`select_related` / `prefetch_related` / explicit projections), pass narrow read-only view models instead of raw mutable ORM graphs, and never disable HTML auto-escaping on untrusted input.

## 4. Model-View-Presenter (MVP / Passive View) for Deterministic UI Unit Testing

In imperative UI frameworks where widgets own mutable state (WinForms, legacy desktop/mobile views, terminal/Canvas shells), Martin Fowler's **Passive View (MVP)** makes presentation logic 100% unit-testable without launching a UI runtime:

- **Passive View:** Implements a narrow interface (`OrderFormView`) exposing only primitive display setters (`showTotal(formatted)`, `showValidationError(message)`) with **zero `if/else` business or formatting logic**.
- **Presenter:** Receives UI events, calls Domain Use Cases, formats display state, and commands the `View` interface. Tests inject a lightweight in-memory Fake View and run in milliseconds.
- **YAGNI Stop-Rule:** Do not force imperative MVP `View` interfaces onto declarative component frameworks (React, Vue, SwiftUI, Jetpack Compose) that already express UI as a pure function of state.

## 5. Model-View-ViewModel (MVVM) & Reactive State Binding

Introduced by John Gossman for declarative binding systems (WPF) and now standard across SwiftUI (`@Observable`), Jetpack Compose (`ViewModel` + `StateFlow`), Vue Composables, and Angular Signals:

- **Strict One-Way Structural Dependency (`View -> ViewModel -> UseCase/Domain`):** The `View` subscribes declaratively to observable state properties and invokes intent commands on the `ViewModel`. The `ViewModel` **never** imports or holds a reference to a `View`, DOM node, or UI widget.
- **Prevent Massive ViewModels & Binding Storms:**
  - Expose a single cohesive immutable `UiState` (Discriminated Union: `loading | ready | error`) rather than 12 independent mutable flags that allow impossible states.
  - Prefer one-way state down + explicit intent callbacks up over cyclic two-way bindings that trigger cascading re-renders.
  - Inject Domain Use Cases or Repositories into the `ViewModel`—never call raw `fetch`/`SQL` directly inside presentation state holders.

## 6. Action-Domain-Responder (ADR Pattern) for Single-Action HTTP / JSON APIs

For JSON/REST APIs without server-rendered HTML Views, Paul M. Jones's **Action-Domain-Responder** refines Web MVC cleanly for HTTP:

| Role          | Responsibility                                                                           |
| :------------ | :--------------------------------------------------------------------------------------- |
| **Action**    | Single-purpose endpoint handler (`PlaceOrderAction`): parses & validates HTTP input only |
| **Domain**    | Pure Use Case / Domain Service returning a typed Discriminated Union outcome             |
| **Responder** | Translates Domain outcomes into HTTP status codes, headers, DTO JSON, or RFC 9457 errors |

- Replacing a 15-method `OrdersController` with focused single-action handlers eliminates unrelated constructor dependencies (high cohesion, low Fan-Out) and aligns directly with **Vertical Slice** and **Hexagonal** architectures.

## 7. Unidirectional Component Data Flow & Hybrid Server/Client Component Split

Modern web frontends moved past bidirectional client-side MVC (where models and views mutated each other in hard-to-trace cascades) to two disciplined rules:

1. **Unidirectional Data Flow (`State -> View -> Action -> Reducer/Store -> State`):** Views render deterministically from state and emit explicit actions/events; state transitions occur in one predictable place.
2. **Server State vs Local UI State Boundary:** Let Server Components, framework loaders/actions (Next.js App Router, Nuxt, Remix), or query caches (TanStack Query / SWR) own remote server data, caching, and invalidation. Reserve client stores exclusively for genuine cross-component ephemeral UI state.

## 8. Incremental Strangler Refactoring from Fat-MVC to Clean / Hexagonal or Modular Monolith

When a classic MVC codebase grows past ~25–30 files across multiple domains and slows down under Fat Controllers and coupled ORM models, refactor incrementally in 5 safe steps:

1. **Lock Route Behavior First:** Add HTTP / integration characterization tests pinning status codes, redirects, and JSON/HTML outputs for the target slice.
2. **Extract Edge Validation:** Move request parsing and schema validation out of controller bodies into typed boundary schemas/DTOs.
3. **Extract Pure Use Cases / Domain Services:** Pull multi-step workflows out of Fat Controllers and ORM callbacks (`before_save` / `post_save`) into framework-free domain services.
4. **Invert Persistence Behind Repository Ports:** Pass a narrow Repository interface into each Use Case so the MVC Controller becomes a thin **Hexagonal Driving Adapter** and unit tests run without a database.
5. **Regroup by Business Domain (Modular Monolith):** Once sibling domains collide inside shared `controllers/` and `services/`, partition top-level folders into `modules/<domain>/` with explicit public entry points (`architectural-styles`).

## 9. Enterprise Presentation Pattern Matrix Across Language Environments

In large multi-squad organizations (banking, telecom, e-commerce, and platform tech companies), teams select presentation patterns for **cross-team standardization**, **headless CI unit testability**, and **long-term maintainability**:

| Language / Platform                        | Primary Enterprise Pattern                                                                       | Ecosystem & State Tooling                                                            | Enterprise Standardization Rationale                                                     |
| :----------------------------------------- | :----------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **TypeScript / JS (Web Frontend)**         | Component + Unidirectional Flow / Custom-Hook MVVM (`React`), Component-Service MVVM (`Angular`) | React / Next.js + TanStack Query + Redux Toolkit / Zustand; Angular + Signals / RxJS | Separates server cache from UI state; keeps multi-team micro-frontends predictable       |
| **Swift (iOS)**                            | `MVVM-C` (MVVM + Coordinator), `VIPER` / `Clean Swift (VIP)`, `TCA`                              | SwiftUI / UIKit, Combine, Swift Concurrency (`async/await`)                          | Eliminates Massive ViewControllers; isolates navigation, deep links, and modular flows   |
| **Kotlin (Android)**                       | `MVVM` + UDF, `MVI (Model-View-Intent)`                                                          | Jetpack Compose, `ViewModel`, Coroutines + `StateFlow`, Hilt / Dagger                | Aligns with Android official architecture; enforces a single immutable `UiState`         |
| **Dart (Flutter)**                         | `BLoC (Business Logic Component)`, `Riverpod`                                                    | `flutter_bloc`, immutable event/state classes                                        | Strict `Event-in / State-out` contract ensures uniform code and audit logs across squads |
| **C# (.NET)**                              | `MVVM` (Desktop/Mobile/Blazor), `MVC` / `Minimal API` + `REPR`                                   | ASP.NET Core, WPF, .NET MAUI, Avalonia, Blazor, MediatR (CQRS)                       | Native XAML data binding for MVVM; clean Request-Endpoint-Response CQRS pipelines        |
| **Java (Enterprise)**                      | Legacy `Web MVC` -> Modern `API Presentation Layer` / `BFF`                                      | Spring Boot (Spring MVC / WebFlux), MapStruct, Jakarta EE                            | Decoupled backends treat `@RestController` + DTO mappers as the outer presentation edge  |
| **Go / Python / Node.js / Rust (Backend)** | `ADR` / Layered API Presentation (`Handler` + `DTO`) & `BFF`                                     | Gin / Echo, FastAPI / DRF, NestJS, Axum                                              | Validates requests, shapes client-specific JSON/gRPC payloads, and shields domain logic  |
| **Interactive TUI & CLI**                  | `MVU (Model-View-Update / Elm Architecture)` & CLI `ADR`                                         | Bubble Tea, Ratatui, Ink, Commander                                                  | Deterministic `State -> Update(Msg) -> View(State)` loop or thin CLI Driving Adapter     |

### Three Enterprise Selection Pillars

1. **Unidirectional Data Flow:** Modern enterprise presentation (`MVI`, `BLoC`, `Redux`, `TCA`, `MVU`) enforces a single cycle (`Action/Event -> Logic -> State -> UI`) so state transitions remain traceable at scale.
2. **Declarative UI (`UI = f(State)`):** React, Jetpack Compose, SwiftUI, and Flutter render declaratively from immutable state snapshots rather than imperative widget mutation from controllers.
3. **Zero-UI-Import Headless CI Unit Testability:** Enforce an iron rule that `ViewModel`, `Presenter`, `Interactor`, and `BLoC` classes **never** import UI toolkit types (`UIKit`, `Android Views`, DOM, or Flutter widgets) so CI unit tests execute in seconds without emulators or browsers.

## 10. Enterprise Mobile Native & Cross-Platform Patterns (MVVM-C, VIPER / Clean Swift, MVI & Flutter BLoC)

- **Kotlin (Android — `MVVM` & `MVI`):** Standard modules pair Clean Architecture with `ViewModel` exposing `StateFlow` to Jetpack Compose; high-complexity flows (payments, checkout, authentication) adopt **MVI (Model-View-Intent)** with a single immutable `UiState` (Single Source of Truth) so mutually exclusive states (`Loading` vs `Error` vs `Ready`) cannot collide on screen.
- **Swift (iOS — `MVVM-C`, `VIPER`, `Clean Swift (VIP)` & `TCA`):**
  - **`MVVM-C` (MVVM + Coordinator):** Extracts screen transitions, deep linking, and cross-module routing into a dedicated `Coordinator` / `Router`, keeping `View`s and `ViewModel`s reusable and decoupled.
  - **`VIPER` & `Clean Swift (VIP)`:** Enforces strict role boundaries (`View`, `Interactor`, `Presenter`, `Entity`, `Router` in a unidirectional `View -> Interactor -> Presenter -> View` cycle) used across large banking apps to maximize parallel squad development and unit-test coverage.
  - **`TCA` (The Composable Architecture):** Unidirectional SwiftUI reducer architecture for deterministic state composition and testing.
- **Dart (Flutter — `BLoC` & `Riverpod`) and Terminal `MVU`:** Enterprise Flutter teams standardize on **BLoC (`flutter_bloc`)** because mandatory `Event-in / State-out` contracts keep 50+ engineers writing uniform, reviewable, and log-traceable state machines. Interactive TUIs apply the same discipline via **MVU (`Model-View-Update`)**.

## 11. Enterprise Web Frontend & Decoupled API / BFF Presentation Layers

- **Enterprise TypeScript Web (`React` vs `Angular`):**
  - **React / Next.js:** Pair pure Presentational components with **Custom-Hook ViewModels** (`Container / Presentational` via hooks), isolate remote data fetching/caching in **TanStack Query** (or Server Components), and restrict **Redux Toolkit / Zustand** to genuine cross-feature client state across micro-frontends.
  - **Angular:** Leverage built-in **Component-Service MVVM** (`Component` + HTML template binding + DI `Service`) with **Signals** and **RxJS** for large banking and back-office platforms.
- **Decoupled Backend API Presentation & `BFF (Backend for Frontend)`:**
  - **API Presentation Layer (`Java`, `C#`, `Go`, `Python`, `Node.js`):** Treat REST/GraphQL/gRPC controllers and Minimal API / `REPR` endpoints as thin translators backed by explicit DTO mappers (`MapStruct`, `Pydantic`, `Zod`) and CQRS mediators (`MediatR`), never leaking ORM entities directly to clients.
  - **`BFF (Backend for Frontend)`:** When Web, iOS, and Android require tailored payload shapes aggregated from multiple downstream services, place a dedicated **BFF** (commonly in Node.js `NestJS`, `Go`, `Kotlin`, or `Java`) at the presentation edge—strictly for payload aggregation, formatting, and edge auth translation, never core business invariants.
