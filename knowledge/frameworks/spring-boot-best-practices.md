---
title: Spring Boot 3 Best Practices (Java 21+, Records, ProblemDetail & Sliced Tests)
category: framework
tags: [framework, spring-boot, java, jpa, transactions, rest, backend]
summary: "Deep idiomatic Spring Boot 3.3+ guide covering constructor DI, @ConfigurationProperties records, DTO isolation from JPA @Entity, ProblemDetail, @Transactional boundaries, and fast sliced tests."
isCore: false
patterns:
  - patternName: Record DTOs & ProblemDetail (Never Expose JPA @Entity)
    classification: Spring Boot Idiom
    problemSignals:
      [
        returning jpa entity directly from spring RestController,
        spring LazyInitializationException in json serialization,
        inconsistent spring error response,
      ]
    whenToUse: "Accept `@Valid` Java `record` request DTOs and return explicit `record` response DTOs from `@RestController`, translating domain exceptions centrally in `@RestControllerAdvice` into RFC 9457 `ProblemDetail`."
    stopRule: Never bind HTTP request bodies directly onto JPA `@Entity` classes—this prevents mass-assignment bugs and accidental persistence mutations.
  - patternName: Constructor DI & @ConfigurationProperties Records
    classification: Spring Boot Idiom
    problemSignals:
      [
        spring @Autowired field injection,
        scattered @Value property strings across beans,
        unvalidated spring application config,
      ]
    whenToUse: "Inject `private final` dependencies via a single constructor (omitting `@Autowired` when only one constructor exists) and bind typed, validated config using `@ConfigurationProperties` Java `record`s."
    stopRule: Avoid `@Value(\"${...}\")` for multi-field integration config—group cohesive settings into one `@Validated` `@ConfigurationProperties` record.
  - patternName: Short @Transactional Boundaries & Sliced Test Pyramid
    classification: Spring Boot Idiom
    problemSignals:
      [
        external http call inside spring @Transactional method,
        jpa n+1 query problem,
        slow @SpringBootTest on every unit test,
      ]
    whenToUse: "Place `@Transactional` on application service boundaries (`readOnly = true` for reads), keep external HTTP/RPC calls outside open DB transactions, and use plain JUnit plus `@WebMvcTest` / `@DataJpaTest` slices instead of full `@SpringBootTest` everywhere."
    stopRule: Reserve `@SpringBootTest` for a small set of end-to-end smoke tests covering full bean wiring.
---

# Spring Boot 3 Best Practices (Java 21+ Production Discipline)

Idiomatic Spring Boot 3.3+ combines **constructor injection, Java `record` DTOs & config properties, strict JPA `@Entity` isolation, RFC 9457 `ProblemDetail`, and fast sliced tests**.

## 1. Thin `@RestController` + `record` DTOs + `@RestControllerAdvice` `ProblemDetail`

Never expose JPA `@Entity` classes in controller signatures—doing so leaks DB schemas, triggers `LazyInitializationException`, and invites mass-assignment vulnerabilities.

```java
// Anti-pattern: field injection + exposing JPA @Entity directly
@RestController
public class OrderController {
    @Autowired
    private OrderRepository repo;

    @PostMapping("/orders")
    public OrderEntity create(@RequestBody OrderEntity entity) {
        return repo.save(entity);
    }
}

// Idiomatic Spring Boot 3 + Java 21: constructor DI + validated record DTOs
@RestController
@RequestMapping("/api/v1/orders")
class OrderController {
    private final PlaceOrderUseCase placeOrder;

    OrderController(PlaceOrderUseCase placeOrder) {
        this.placeOrder = placeOrder;
    }

    @PostMapping
    ResponseEntity<OrderResponse> create(@Valid @RequestBody CreateOrderRequest request) {
        var created = placeOrder.execute(request.toCommand());
        return ResponseEntity.status(HttpStatus.CREATED).body(OrderResponse.from(created));
    }
}
```

Translate domain exceptions in one `@RestControllerAdvice` returning Spring 6's built-in `ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage())`.

## 2. Typed `@ConfigurationProperties` Records Over Scattered `@Value`

```java
@Validated
@ConfigurationProperties(prefix = "app.billing")
public record BillingProperties(
    @NotBlank String apiBaseUrl,
    @NotNull Duration requestTimeout
) {}
```

Missing or malformed config fails fast at startup rather than crashing at runtime when the endpoint is first hit.

## 3. `@Transactional` & JPA Query Hygiene

- Annotate read-only service methods with `@Transactional(readOnly = true)` to skip dirty-checking overhead.
- **Never** perform remote HTTP calls, email sends, or long file I/O inside an open `@Transactional` method—holding DB connections across network latency exhausts the HikariCP pool.
- Default JPA `@ManyToOne` / `@OneToOne` to `FetchType.LAZY` and prevent N+1 queries with explicit DTO projections, `JOIN FETCH`, or `@EntityGraph`.

## 4. Fast Test Slices Over `@SpringBootTest` Everywhere

- **Domain & Use Cases:** Plain JUnit 5 + fakes (zero Spring context startup).
- **Web Boundary:** `@WebMvcTest(OrderController.class)` verifying validation, status codes, and `ProblemDetail` serialization.
- **Persistence:** `@DataJpaTest` backed by Testcontainers (real Postgres/MySQL, never H2 masking SQL dialect bugs).
- **End-to-End Wiring:** A handful of `@SpringBootTest` smoke tests.
