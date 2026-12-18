---
title: NestJS Best Practices (Clean Feature Modules & Thin Controllers)
category: framework
tags: [framework, nestjs, typescript, backend, clean-architecture, di, validation]
summary: "Deep idiomatic NestJS guide covering thin controllers, domain isolation from decorators and ORM entities, boundary validation pipes, exception filters, and acyclic modules without forwardRef."
isCore: false
patterns:
  - patternName: Thin NestJS Controllers & Domain Isolation
    classification: NestJS Idiom
    problemSignals: [business logic inside nestjs controller, throwing HttpException inside nestjs repository or domain, leaking typeorm or prisma entity from controller]
    whenToUse: Keep `@Controller()` classes strictly limited to HTTP routing, guard/pipe metadata, and DTO-to-response mapping while keeping domain services free of HTTP exceptions and ORM entities.
    stopRule: Never return raw ORM entity instances directly from HTTP handlers—map to explicit response DTOs so internal columns never leak.
  - patternName: Strict Global ValidationPipe & Exception Filter Mapping
    classification: NestJS Idiom
    problemSignals: [unvalidated nestjs request body, mass assignment extra fields in nestjs dto, duplicated try catch HttpException across nestjs controllers]
    whenToUse: Enable global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` (or Zod pipe) at the HTTP boundary and map typed domain errors to HTTP status codes in a central `@Catch()` Exception Filter.
    stopRule: Keep `@Catch()` filters deterministic and explicit—do not swallow unexpected 500 errors or leak stack traces to clients.
  - patternName: Acyclic Feature Modules (Ban forwardRef Band-Aids)
    classification: NestJS Idiom
    problemSignals: [nestjs forwardRef circular module dependency, giant shared AppModule exporting everything, unit tests booting full Nest TestingModule for pure logic]
    whenToUse: Organize NestJS by bounded feature modules (`OrdersModule`, `BillingModule`) exporting only narrow public contracts, breaking cycles via extracted ports or domain events rather than `forwardRef(() => ...)`.
    stopRule: Test pure use-cases and domain services directly with plain `new` instead of booting `Test.createTestingModule()` for every unit test.
---

# NestJS Best Practices (Clean Feature Modules & Thin Controllers)

Idiomatic NestJS leverages Nest's DI and module system as an **outer wiring shell** while keeping controllers thin, modules acyclic, and domain rules independently testable.

## 1. Thin Controllers & Domain Error Translation via Exception Filters

Never throw `NotFoundException` or `BadRequestException` inside domain services or repositories—that couples business logic to HTTP. Throw typed domain errors and translate them once at the HTTP edge.

```ts
// Anti-pattern: ORM query + business rule + HTTP exception tangled inside controller
@Controller("orders")
export class OrdersController {
  @Post()
  async create(@Body() body: any) {
    const existing = await this.prisma.order.findUnique({ where: { code: body.code } });
    if (existing) throw new ConflictException("Duplicate");
    return this.prisma.order.create({ data: body });
  }
}

// Idiomatic NestJS: thin controller + validated DTO + pure use-case + ExceptionFilter
@Controller("orders")
export class OrdersController {
  public constructor(private readonly placeOrder: PlaceOrderUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  public async create(@Body() dto: CreateOrderDto): Promise<OrderResponseDto> {
    const order = await this.placeOrder.execute(dto);
    return toOrderResponseDto(order);
  }
}
```

## 2. Boundary Validation & Strict Whitelisting

- Configure a strict global pipe in `main.ts`:

  ```ts
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  ```

- Never trust raw `@Body()` or `@Query()` without a validated DTO class or Zod validation pipe.

## 3. Acyclic Feature Modules (Zero `forwardRef()`)

- If `OrdersModule` and `BillingModule` need `forwardRef(() => ...)`, you have an **Acyclic Dependencies Principle (ADP)** violation. Break the cycle by introducing a domain event (`EventEmitter2` / message bus) or extracting a small shared contract token (`InjectionToken`).
- Export only the public facade/use-cases from each module's `exports: [...]`; keep repositories and internal adapters private to the module.

## 4. Fast Unit Tests Without `Test.createTestingModule` Bloat

- Because services use plain `constructor(private readonly repo: OrderRepository)` injection, test core business logic with plain `new PlaceOrderUseCase(new InMemoryOrderRepository())` in milliseconds.
- Reserve `Test.createTestingModule` for HTTP contract / guard / pipe integration tests.
