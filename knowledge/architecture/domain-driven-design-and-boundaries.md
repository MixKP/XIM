---
title: "Domain-Driven Design (DDD), System Boundaries, Balancing Coupling & Distributed Workflows"
category: architecture
tags:
  [
    architecture,
    ddd,
    domain-driven-design,
    subdomains,
    bounded-context,
    context-map,
    anti-corruption-layer,
    event-storming,
    aggregates,
    connascence,
    saga,
    outbox,
    contract-testing,
  ]
summary: "Strategic and Tactical DDD playbook grounded in the Software Architecture Guild (Eric Evans, Vaughn Vernon, Vlad Khononov) covering Subdomain triage, Bounded Contexts, Context Mapping & ACL, Event Storming, Aggregates, 3-dimensional Balancing Coupling, Saga workflows, Transactional Outbox/Inbox, and Consumer-Driven Contracts."
isCore: false
patterns:
  - patternName: "Strategic Subdomain Triage (Core vs Supporting vs Generic Subdomains)"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "over-engineering generic auth or email utility with heavy custom domain model",
        "treating core business differentiator like trivial crud script without domain isolation",
        "classifying core supporting generic subdomains to allocate architecture investment",
      ]
    whenToUse: "Classify every business capability into **Core Subdomain** (competitive differentiator -> invest in rich domain models, Hexagonal/Clean isolation, and deep TDD), **Supporting Subdomain** (domain-adjacent -> keep simple with Layered/Modular CRUD), or **Generic Subdomain** (solved commodity like auth, billing, or notifications -> buy SaaS or adopt vetted OSS behind a thin adapter)."
    stopRule: "Never build custom full-ceremony Tactical DDD aggregates for a Generic or simple Supporting subdomain when off-the-shelf tooling or plain CRUD solves it safely."
  - patternName: "Ubiquitous Language & Bounded Context Decomposition"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "enterprise god entity User or Order shared across billing shipping and auth modules",
        "ambiguous overloaded business term meaning different things to different teams",
        "bounded context decomposition ubiquitous language semantic boundary",
      ]
    whenToUse: "Establish explicit **Bounded Contexts** where each capability owns its own **Ubiquitous Language**, domain model, and data schema (for example, `Order` in Sales vs `Invoice` in Billing vs `Parcel` in Fulfillment) so models stay small, unambiguous, and independently evolvable."
    stopRule: "Never force one unified canonical database model across unrelated business domains when conflicting field semantics force nullable columns and conditional branches everywhere."
  - patternName: "Context Mapping & Anti-Corruption Layer (ACL)"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "protecting core bounded context from legacy erp schema pollution anti-corruption layer",
        "third-party vendor dto or upstream api jargon leaking directly into domain services",
        "context mapping customer supplier open host service shared kernel conformist",
      ]
    whenToUse: "Document upstream/downstream integration relationships explicitly using **Context Mapping** (*Customer-Supplier*, *Open Host Service / Published Language*, *Shared Kernel*, *Conformist*, *Separate Ways*), and place an **Anti-Corruption Layer (ACL)** adapter at the boundary whenever a Core Subdomain consumes a messy legacy or third-party API."
    stopRule: "Do not build an ACL between two friendly internal contexts that already share a clean, versioned Published Language when simple DTO mapping suffices."
  - patternName: "Collaborative Event Storming (Domain Events -> Commands -> Actors -> Policies -> Aggregates)"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "jumping straight into database table schemas before understanding business workflow events",
        "collaborative event storming workshop discovering domain events commands policies aggregates",
        "unclear bounded context boundaries between product owners and engineers",
      ]
    whenToUse: "Run a fast **Event Storming** timeline before designing schemas or services: map past-tense **Domain Events** (`OrderPlaced`, `PaymentCaptured`), attach triggering **Commands** and **Actors**, identify reactive **Policies** (`whenever X occurs, do Y`), and draw **Bounded Context** boundaries wherever vocabulary, ownership, or lifecycle pivots."
    stopRule: "Skip formal multi-day workshop ceremonies for isolated technical utilities or single-table admin features whose workflow is already unambiguous."
  - patternName: "Tactical DDD Building Blocks: Aggregate Roots, Value Objects & Domain Events"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "deep mutable object graph spanning multiple aggregates locking half the database",
        "primitive obsession passing raw string currency or email instead of value object",
        "aggregate root transactional invariant boundary reference by id only",
      ]
    whenToUse: "In **Core Subdomains**, guard transactional invariants inside small **Aggregates** accessed strictly through one **Aggregate Root**, replace raw primitives with immutable self-validating **Value Objects**, reference external Aggregates **by ID only**, and mutate at most **one Aggregate per database transaction**."
    stopRule: "Never model an entire parent-child hierarchy (such as `Customer -> 10,000 Orders -> LineItems`) as a single Aggregate—keep Aggregates as small as the true consistency invariant allows."
  - patternName: "Multi-Dimensional Coupling Balance (Integration Strength x Distance x Volatility)"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "vlad khononov balancing coupling integration strength distance volatility",
        "connascence high integration strength across long team or network distance",
        "distributed monolith sharing internal database tables across separately deployed services",
      ]
    whenToUse: "Evaluate every boundary across Vlad Khononov's three dimensions—**Integration Strength** (*Intrusive > Functional > Model > Contract*), **Distance** (same file/module vs cross-service/cross-team), and **Volatility** (rate of change). Pair high integration strength with short distance (**High Cohesion**), and require loose **Contract** coupling whenever distance or volatility is high."
    stopRule: "Never share internal database tables or private ORM entities across remote services or separate teams (Intrusive Coupling at maximum Distance)."
  - patternName: "Distributed Workflows: Saga Pattern (Orchestration vs Choreography) & Compensating Actions"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "distributed two-phase commit lock across microservices failing under network partition",
        "multi-service workflow requiring compensating rollback on partial failure saga",
        "choosing saga orchestration vs choreography for distributed business transaction",
      ]
    whenToUse: "Replace distributed 2PC locks with the **Saga Pattern** (sequence of local transactions paired with explicit **Compensating Actions**): choose **Choreography** (decentralized event reactions) for simple 2–3 step decoupled flows, and **Orchestration** (explicit state-machine coordinator) when branching, timeouts, auditability, and structured rollback are required."
    stopRule: "Avoid distributed Sagas altogether when the participating entities belong in the same Bounded Context and can commit atomically inside a single local ACID database transaction."
  - patternName: "Transactional Outbox / Inbox Reliability & Consumer-Driven Contract Evolution"
    classification: DDD & Boundary Architecture
    problemSignals:
      [
        "dual-write bug between database commit and kafka event publish transactional outbox",
        "duplicate message delivery causing double charge missing idempotent inbox",
        "breaking downstream consumers with unversioned schema changes consumer-driven contracts",
      ]
    whenToUse: "Eliminate the **Dual-Write Bug** by persisting domain state and an `outbox_events` record inside **one atomic local DB transaction** (relayed asynchronously by a worker or CDC), deduplicate at-least-once deliveries on the receiver via an idempotent **Inbox** keyed by `message_id`, and protect cross-boundary schemas with additive backward-compatible changes and **Consumer-Driven Contract Testing**."
    stopRule: "Never publish an integration event directly inside an HTTP handler after `db.commit()` without an Outbox or idempotent retry mechanism when event loss corrupts downstream state."
---

# Domain-Driven Design (DDD), System Boundaries, Balancing Coupling & Distributed Workflows

Grounded in the **Software Architecture Guild** curriculum (_Domains_ & _Boundaries_), _Domain-Driven Design_ (Eric Evans), _Implementing DDD_ (Vaughn Vernon), and _Balancing Coupling in Software Design_ (Vlad Khononov).

## 1. Strategic Subdomain Triage (Core vs Supporting vs Generic Subdomains)

Not every module deserves the same architectural investment. Classify subdomains before choosing implementation depth:

| Subdomain Type | Business Role                             | Recommended Architecture & Investment                               |
| :------------- | :---------------------------------------- | :------------------------------------------------------------------ |
| **Core**       | Unique competitive advantage / moat       | Custom rich domain model, Hexagonal/Clean isolation, strict TDD     |
| **Supporting** | Necessary domain glue, non-differentiator | Pragmatic Layered or Modular CRUD with clear service boundaries     |
| **Generic**    | Solved industry commodity (auth, mail)    | Buy SaaS or adopt vetted OSS wrapped behind a thin outbound adapter |

## 2. Ubiquitous Language & Bounded Context Decomposition

- A **Bounded Context** defines the exact semantic and structural boundary inside which a single **Ubiquitous Language** and domain model apply without ambiguity.
- Split overloaded enterprise nouns (`User`, `Product`, `Order`) into context-specific models (`CatalogItem`, `BillingLineItem`, `FulfillmentParcel`) so each context owns its own data schema and evolves without breaking sibling teams.

## 3. Context Mapping & Anti-Corruption Layer (ACL)

Map every cross-context dependency explicitly before writing integration code:

- **Customer-Supplier / Open Host Service (OHS) + Published Language:** Upstream publishes a clean, versioned, domain-oriented contract for downstream consumers.
- **Shared Kernel:** Minimal shared primitives (`Money`, `Result`) co-owned under strict automated tests—keep tiny.
- **Conformist:** Downstream adopts upstream's model verbatim (acceptable only for low-value Supporting/Generic contexts).
- **Anti-Corruption Layer (ACL):** Dedicated adapter/translator shielding a **Core Subdomain** from messy legacy ERPs, SOAP payloads, or third-party vendor schemas so foreign jargon never leaks into domain policy.

## 4. Collaborative Event Storming (`Domain Events -> Commands -> Actors -> Policies -> Aggregates`)

Before designing database tables, align engineers and domain experts on a shared timeline:

1. **Domain Events (Past Tense):** `OrderPlaced`, `StockReserved`, `PaymentFailed`, `OrderCancelled`.
2. **Commands & Actors:** Who triggered each event (`Customer -> PlaceOrder`).
3. **Policies:** Automated reactive rules (`Whenever PaymentFailed -> ReleaseReservedStock`).
4. **Aggregates & Context Seams:** Group tightly coupled Commands + Events into Aggregates and draw Bounded Context lines wherever terminology or team ownership changes.

## 5. Tactical DDD Building Blocks: Aggregate Roots, Value Objects & Domain Events

- **Aggregate Root:** Sole entry point enforcing transactional invariants over its child entities.
- **Small Aggregates & ID-Only References:** Reference sibling Aggregates strictly by typed ID (`customerId: CustomerId`), never by direct mutable object references, and commit **one Aggregate per transaction**.
- **Value Objects:** Prefer immutable, self-validating value types (`EmailAddress`, `Money`, `DateRange`) over primitive strings and numbers so invalid states become unrepresentable.

## 6. Multi-Dimensional Coupling Balance (`Integration Strength x Distance x Volatility`)

Following **Vlad Khononov's** 3-dimensional model, coupling is never purely "bad"—it must be **balanced** across three axes:

| Integration Strength (Strongest -> Weakest) | What Is Shared across Boundary                  | Safe Distance                         |
| :------------------------------------------ | :---------------------------------------------- | :------------------------------------ |
| **1. Intrusive**                            | Private internals, shared DB tables, reflection | Never across module/service borders   |
| **2. Functional**                           | Co-evolving business logic & invariants         | Same module / Bounded Context only    |
| **3. Model**                                | Shared domain classes or rich DTO graphs        | Same service or tight Shared Kernel   |
| **4. Contract**                             | Minimal, versioned public API / event schema    | Across services, teams & external API |

- **Design Rule:** `High Integration Strength + Short Distance = High Cohesion`. `High Integration Strength + Long Distance + High Volatility = Global Pain (Distributed Monolith)`.

## 7. Distributed Workflows: Saga Pattern (Orchestration vs Choreography) & Compensating Actions

| Saga Style        | Coordination Mechanism               | Best Fit                                                                 | Watch-Out                                                    |
| :---------------- | :----------------------------------- | :----------------------------------------------------------------------- | :----------------------------------------------------------- |
| **Choreography**  | Decentralized domain event reactions | Simple 2–3 step linear workflows across independent contexts             | Cyclic event chains & hard-to-trace failures when steps grow |
| **Orchestration** | Central state-machine orchestrator   | Multi-step workflows with branching, timeouts, and compensating rollback | Keep orchestrator thin (workflow state only, no domain math) |

- Every forward step in a Saga must pair with an **idempotent Compensating Action** (e.g., `ReserveInventory` <-> `ReleaseInventory`) because partial failures cannot rely on database rollback across services.

## 8. Transactional Outbox / Inbox Reliability & Consumer-Driven Contract Evolution

- **Transactional Outbox (Zero Dual-Write Loss):** Insert the business entity update and the serialized `outbox_events` row inside **the exact same local ACID transaction**. A background relay (or Debezium CDC) publishes pending rows and marks them dispatched.
- **Idempotent Inbox (At-Least-Once Safety):** Consumers record processed `message_id` keys inside their local transaction so retried deliveries never apply twice.
- **Contract Evolution & Testing:** Evolve public schemas strictly via additive, backward-compatible changes (Expand-and-Contract) and verify compatibility automatically in CI using **Consumer-Driven Contract Tests**.
