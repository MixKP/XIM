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
