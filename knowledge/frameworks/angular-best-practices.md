---
title: Angular Best Practices (Modern Angular 18/19+ Standalone & Signals)
category: framework
tags: [framework, angular, signals, standalone, rxjs, onpush, typescript, frontend]
summary: "Deep idiomatic Angular 18/19+ guide covering Standalone components, Signals (input/output/computed), native @if/@for control flow, OnPush, inject(), and RxJS interop."
isCore: false
patterns:
  - patternName: Standalone OnPush Components & Native Control Flow
    classification: Angular Idiom
    problemSignals:
      [
        legacy angular ngModule boilerplate,
        angular ngIf ngFor structural directives,
        default zone change detection performance,
      ]
    whenToUse: "Build every new Angular component as Standalone with `ChangeDetectionStrategy.OnPush` and native control flow (`@if`, `@for (item of items(); track item.id)`, `@switch`) instead of legacy `NgModule`s and `*ngIf`/`*ngFor`."
    stopRule: Avoid creating shared `CommonModule` barrel imports when native `@if`/`@for` and targeted pipe imports keep component dependencies explicit.
  - patternName: Signal-First State (input / output / computed / linkedSignal)
    classification: Angular Idiom
    problemSignals:
      [
        angular effect mutating another signal,
        legacy @Input @Output decorator boilerplate,
        ngOnChanges manual prop synchronization,
      ]
    whenToUse: "Declare component contracts with `input()` / `input.required()` / `output()` / `model()` and derive synchronous state with `computed()` or `linkedSignal()` rather than mutating signals inside `effect()`."
    stopRule: Reserve `effect()` strictly for bridging reactive state to imperative non-Angular APIs (canvas, localStorage, analytics, DOM focus).
  - patternName: inject() DI & Signal-RxJS Interop (toSignal / takeUntilDestroyed)
    classification: Angular Idiom
    problemSignals:
      [
        angular manual subscribe memory leak,
        angular ngOnDestroy Subject unsubscribe boilerplate,
        constructor dependency injection clutter,
      ]
    whenToUse: "Inject services into `private readonly` fields via `inject(...)`, bridge async RxJS streams (`switchMap`, `debounceTime`, HTTP) into templates via `toSignal(...)`, and guard any imperative subscription with `takeUntilDestroyed()`."
    stopRule: Do not wrap simple synchronous UI state in RxJS `BehaviorSubject` when a plain `signal()` is simpler and avoids subscription lifecycle overhead.
---

# Angular Best Practices (Modern Angular 18/19+ Standalone & Signals)

LLMs often emit obsolete Angular 8–14 patterns (`NgModule`, `*ngIf`, `BehaviorSubject`, manual `ngOnDestroy` teardown). Idiomatic modern Angular is **Standalone, `OnPush`, Signal-first, `inject()`-based, and uses native `@if`/`@for` control flow**.

## 1. Standalone + `OnPush` + Native `@if` / `@for` (Zero New `NgModule`s)

```ts
// Anti-pattern: legacy NgModule + @Input decorators + *ngFor + manual subscribe
@Component({
  selector: "app-order-list",
  template: `<div *ngFor="let order of orders">{{ order.id }}</div>`,
})
export class OrderListComponent implements OnInit, OnDestroy {
  @Input() status = "open";
  orders: Order[] = [];
  private sub?: Subscription;
  constructor(private orderApi: OrderApiService) {}
  ngOnInit() {
    this.sub = this.orderApi.list(this.status).subscribe((res) => (this.orders = res));
  }
  ngOnDestroy() {
    this.sub?.unsubscribe();
  }
}

// Idiomatic Modern Angular: Standalone + OnPush + Signals + inject() + @for
@Component({
  selector: "app-order-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visibleOrders().length === 0) {
      <p>No matching orders.</p>
    } @else {
      @for (order of visibleOrders(); track order.id) {
        <app-order-row [order]="order" (selected)="orderSelected.emit($event)" />
      }
    }
  `,
})
export class OrderListComponent {
  private readonly orderStore = inject(OrderStore);

  readonly status = input<OrderStatus>("open");
  readonly orderSelected = output<OrderId>();

  readonly visibleOrders = computed(() =>
    this.orderStore.orders().filter((order) => order.status === this.status()),
  );
}
```

## 2. Signals for Synchronous State, RxJS for Async Event Streams

- **Synchronous UI & derived state:** Use `signal()`, `computed()`, and `linkedSignal()`. Never write `effect(() => { this.derived.set(this.source() * 2); })`—use `computed()` so the dependency graph stays glitch-free and pure.
- **Asynchronous streams & cancellation:** Keep RxJS where it shines (`debounceTime`, `distinctUntilChanged`, `switchMap` cancelling stale HTTP requests, WebSockets) and bridge to templates via `toSignal(stream$, { initialValue: [] })` or `rxResource`.
- **Zero subscription leaks:** If you must call `.subscribe(...)` imperatively, always pipe `takeUntilDestroyed(this.destroyRef)` (or call inside an injection context with `takeUntilDestroyed()`).

## 3. Dependency Injection with `inject()` & Scoped Services

- Prefer `private readonly api = inject(OrderApi)` over long constructor parameter lists—this keeps inheritance/mixins clean and aligns with functional route guards (`CanActivateFn`) and interceptors (`HttpInterceptorFn`).
- Use `providedIn: "root"` for app-wide stateless gateways/stores, and component-level `providers: [DraftFormStore]` for feature state that must reset when the component destroys.

## 4. Smart Container vs Presentational Component Split

- **Smart (Route/Feature) components** inject stores/facades, read route params, and coordinate mutations.
- **Presentational UI components** inject no data services—they accept data strictly via `input()` / `input.required()` and emit user intent via `output()`.
- Always use typed **Reactive Forms** (`FormGroup<{ email: FormControl<string> }>`) with `nonNullable: true` over untyped template-driven forms for non-trivial forms.
