---
title: "Angular (18/19+ Standalone & Signals) & Legacy AngularJS 1.x Best Practices"
category: framework
tags:
  [
    framework,
    angular,
    angularjs,
    signals,
    standalone,
    rxjs,
    onpush,
    router,
    forms,
    upgrade,
    typescript,
    frontend,
  ]
summary: "Comprehensive idiomatic Modern Angular 18/19+ and Legacy AngularJS 1.x guide covering Standalone OnPush components, Signals, native @if/@for/@defer, pure Pipes & Host Directives, inject() & functional HttpClient/Router, typed Reactive Forms, the AngularJS 1.x anti-hallucination firewall, safe 1.x .component()/track by/$sce maintenance, and @angular/upgrade migration."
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
  - patternName: "Pure Pipes, Host/Attribute Directives & Deferrable Views (@defer)"
    classification: Angular Idiom
    problemSignals:
      [
        "impure filter or orderBy pipe inside angular template expression",
        "calling heavy method directly inside angular template interpolation",
        "inheritance base component instead of hostDirectives composition",
        "eagerly bundling heavy below-the-fold chart or editor without @defer",
      ]
    whenToUse: "Format display values with stateless pure `@Pipe`s (`pure: true`) or `computed()` signals instead of calling methods or impure filter/sort pipes on every change-detection pass, compose reusable DOM behaviors via `hostDirectives` and signal queries (`viewChild`, `contentChildren`) rather than component inheritance, and lazy-load heavy below-the-fold subtrees with `@defer (on viewport)` plus `@placeholder`, `@loading (minimum 150ms)`, and `@error` blocks."
    stopRule: "Never recreate AngularJS-style impure `filter` or `orderBy` pipes (`pure: false`) on large lists—derive filtered/sorted arrays inside a `computed()` signal instead."
  - patternName: "Functional HttpClient Interceptors, Lazy Router & Component Input Binding"
    classification: Angular Idiom
    problemSignals:
      [
        "legacy HttpClientModule or class-based HttpInterceptor boilerplate",
        "manual ActivatedRoute paramMap subscribe boilerplate inside component",
        "eagerly importing all route page components into main bundle",
        "class-based CanActivate route guard instead of functional CanActivateFn",
      ]
    whenToUse: "Configure `provideHttpClient(withFetch(), withInterceptors([...]))` with functional `HttpInterceptorFn`s, lazy-load feature routes via `loadComponent` / `loadChildren`, enable `withComponentInputBinding()` so route params and query params bind directly to signal `input()`s without manual `ActivatedRoute` subscriptions, and return `boolean | UrlTree` from functional `CanActivateFn` / `CanMatchFn` guards."
    stopRule: "Never mutate outgoing `HttpRequest` instances in place inside an interceptor—always call `req.clone({ setHeaders: ... })`."
  - patternName: "Strictly Typed Non-Nullable Reactive Forms & Smart/Presentational Split"
    classification: Angular Idiom
    problemSignals:
      [
        "untyped FormGroup or FormControl resetting to null unexpectedly",
        "mixing ngModel two-way binding inside reactive formControlName",
        "presentational UI component injecting HttpClient or Router directly",
        "subscribing to valueChanges without takeUntilDestroyed or toSignal",
      ]
    whenToUse: "Build non-trivial and dynamic (`FormArray`) forms with `inject(NonNullableFormBuilder)` and explicit typed controls (`FormGroup<{ email: FormControl<string> }>`) plus pure `ValidatorFn`s, reserve `[(ngModel)]` or `model()` strictly for trivial 1-2 field inputs, and keep leaf UI components pure (`input()` / `output()` only) while smart route containers handle `HttpClient`/stores/routing."
    stopRule: "Never mix `[(ngModel)]` and `formControlName` on the same input element, and never inject data-fetching services into reusable presentational components."
  - patternName: "AngularJS 1.x vs Modern Angular Firewall & Strangler-Fig Migration (@angular/upgrade)"
    classification: Angular Idiom
    problemSignals:
      [
        "mixing AngularJS $scope ng-controller ng-repeat ng-model into modern Angular",
        "rewriting large legacy AngularJS 1.x application in a risky big-bang freeze",
        "confused between AngularJS angular.module and modern Angular @Component",
        "UpgradeModule hybrid AngularJS to Angular migration boundary",
      ]
    whenToUse: "Enforce a strict syntax and architecture firewall between legacy AngularJS 1.x (`angular.module`, `$scope`, `ng-controller`, `ng-repeat`, `$http`, `$watch`) and modern TypeScript Angular 2–19+ (`@Component`, Signals, `@for`, `HttpClient`), and migrate large AngularJS 1.x codebases incrementally leaf-to-root using `@angular/upgrade/static` (`UpgradeModule`, `downgradeComponent`, `downgradeInjectable`)."
    stopRule: "Never emit AngularJS 1.x directives (`ng-app`, `ng-init`, `ng-controller`, `ng-repeat`, `ng-show`, `$scope`) inside a modern `@angular/core` project, and never emit TypeScript `@Component` decorators inside a plain AngularJS 1.x script."
  - patternName: "Legacy AngularJS 1.x Maintenance: .component() controllerAs, track by & $sce Hygiene"
    classification: Angular Idiom
    problemSignals:
      [
        "angularjs $scope prototype inheritance dot-rule bug across nested ng-controller",
        "slow angularjs $digest cycle with thousands of watchers in ng-repeat table",
        "ng-repeat on select options instead of ng-options breaking object model",
        "unsanitized ng-bind-html or manual $scope.$apply triggering $rootScope:inprog",
      ]
    whenToUse: 'When maintaining an existing AngularJS 1.5–1.8 codebase, author isolated `.component(''orderList'', { bindings: { items: ''<'' }, controllerAs: ''$ctrl'' })` components instead of nested `$scope` controllers, optimize `$digest` performance with `ng-repeat="item in $ctrl.items track by item.id"` and one-time `{{ ::item.code }}` bindings, bind `<select>` elements via `ng-options` rather than `ng-repeat`, use `$http` / `$q` / `$timeout` rather than raw `$scope.$apply()`, and sanitize HTML via `ngSanitize` + `$sce`.'
    stopRule: "Do not add new greenfield features in AngularJS 1.x (EOL since December 2021) when they can be built as modern Standalone Angular components and downgraded or hosted behind a route boundary."
---

# Angular (18/19+ Standalone & Signals) & Legacy AngularJS 1.x Best Practices

Grounded in both the **Modern Angular 18/19+** curriculum (Standalone components, templates/bindings, `@if`/`@for`/`@switch`/`@defer`, Signals, pure Pipes, Host Directives, `inject()` DI, functional `HttpClient`/Router, and typed Reactive Forms) and the **Legacy AngularJS 1.x** curriculum (`angular.module`, expressions, directives, `$scope`/controllers, filters, `$http`, tables, `ng-options`, forms, routing, `$sce`, and `@angular/upgrade` migration). Never mix the two runtimes' syntaxes.

## 1. Standalone + OnPush + Native @if / @for / @switch (Zero New NgModules)

In Angular 19+, components, directives, and pipes are **Standalone by default** (`standalone: true` is implicit). Pair every component with `ChangeDetectionStrategy.OnPush`, explicit template bindings (`{{ }}`, `[prop]`, `(event)`, `[class.active]`, `[attr.aria-label]`), `@let` local template aliases, and built-in `@if` / `@else if` / `@else`, `@for (...; track item.id)` with `@empty`, and `@switch` instead of `NgModule`s and `*ngIf`/`*ngFor`.

```ts
@Component({
  selector: "app-order-list",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderRowComponent],
  template: `
    @let orders = visibleOrders();
    @switch (viewMode()) {
      @case ("compact") {
        @for (order of orders; track order.id) {
          <app-order-row [order]="order" (selected)="orderSelected.emit($event)" />
        } @empty {
          <p>No matching orders.</p>
        }
      }
      @default {
        @if (orders.length > 0) {
          <p>Showing {{ orders.length }} order(s)</p>
        }
      }
    }
  `,
})
export class OrderListComponent {
  private readonly orderStore = inject(OrderStore);

  readonly status = input<OrderStatus>("open");
  readonly viewMode = input<"compact" | "summary">("compact");
  readonly orderSelected = output<OrderId>();

  readonly visibleOrders = computed(() =>
    this.orderStore.orders().filter((order) => order.status === this.status()),
  );
}
```

## 2. Signal-First State (signal, computed, linkedSignal, input, output, model)

- **Component Contracts:** Use `input()`, `input.required()`, `output()`, and `model()` (for two-way bindings like `[(checked)]`) instead of `@Input()` / `@Output()` decorators and `ngOnChanges`.
- **Glitch-Free Derived State:** Use `computed()` for pure derivations and `linkedSignal()` when derived state must remain writable yet automatically reset when a source signal changes (for example, resetting `selectedPage` to `1` when `activeCategory()` changes).
- **Zero Signal Mutation Inside `effect()`:** Never write `effect(() => this.total.set(this.price() * this.qty()))`—compute it with `computed()`. Reserve `effect()` strictly for imperative non-Angular sinks (analytics, `localStorage`, canvas), and use `afterNextRender()` / `afterRender()` for browser-only DOM APIs so SSR never throws on `window` or `document`.

## 3. Pure Pipes, Host / Attribute Directives, Signal Queries & @defer Views

- **Pure `@Pipe`s Over Template Method Calls:** Never call non-trivial methods inside template interpolation (`{{ formatAndFilter(items) }}`) and never recreate AngularJS-style impure `filter` or `orderBy` pipes (`pure: false`). Use stateless pure pipes (`@Pipe({ name: "currencyCode", pure: true })`) for formatting and `computed()` signals for filtering/sorting.
- **Composition via `hostDirectives` & Signal Queries:** Compose cross-cutting DOM behaviors (tooltips, keyboard shortcuts, ripple, focus traps) via `hostDirectives` on a component instead of deep class inheritance, and replace `@ViewChild` / `@ContentChildren` decorators with signal queries (`viewChild.required<ElementRef<HTMLInputElement>>("searchInput")`, `contentChildren(TabDirective)`).
- **Deferrable Views (`@defer`):** Keep initial bundles small by deferring heavy below-the-fold widgets (charts, rich-text editors, maps) with explicit `@placeholder`, `@loading`, and `@error` states:

```html
@defer (on viewport; prefetch on idle) {
<app-revenue-chart [series]="revenueSeries()" />
} @placeholder (minimum 200ms) {
<div class="chart-skeleton" aria-hidden="true"></div>
} @loading (after 100ms; minimum 150ms) {
<p role="status">Loading chart...</p>
} @error {
<p role="alert">Unable to load chart right now.</p>
}
```

## 4. inject() DI, RxJS Interop (toSignal / takeUntilDestroyed) & Functional HttpClient

- **`inject()` & Scoped Providers:** Inject dependencies into `private readonly` fields via `inject(OrderApi)` rather than long constructor parameter lists. Use `providedIn: "root"` for app-wide stateless gateways/stores and component-level `providers: [DraftStore]` for state that must reset when a component destroys.
- **Functional `HttpClient` & Immutable Interceptors:** Configure `provideHttpClient(withFetch(), withInterceptors([authInterceptor]))` in `app.config.ts` instead of `HttpClientModule` and class-based `HttpInterceptor`s. Always clone requests immutably via `req.clone({ setHeaders: ... })`.
- **Signal-RxJS Interop:** Keep RxJS for async event streams (`debounceTime`, `distinctUntilChanged`, `switchMap` cancellation, WebSockets), bridge streams into templates via `toSignal(stream$, { initialValue: [] })` or `rxResource`, and guard any imperative `.subscribe(...)` with `takeUntilDestroyed()`.

```ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthStore).accessToken();
  const outgoing = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(outgoing);
};
```

## 5. Lazy Standalone Routing, Component Input Binding & Functional Guards

- **Lazy Route Code-Splitting:** Register feature routes with `loadComponent` and `loadChildren` inside `provideRouter(routes, withComponentInputBinding())` so every route page loads on demand.
- **Component Input Binding:** With `withComponentInputBinding()`, `:id` path params, query params, and `ResolveFn` data bind directly to `input.required<string>()` on the routed component—eliminating manual `ActivatedRoute.paramMap.subscribe(...)` boilerplate.
- **Functional Guards (`CanActivateFn` / `CanMatchFn`):** Prefer concise pure functions returning `boolean | UrlTree` (`inject(Router).createUrlTree(["/login"])`) over class-based `CanActivate` services.

```ts
export const requireAuthGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(["/login"]);
};

export const APP_ROUTES: Routes = [
  {
    path: "orders/:orderId",
    canActivate: [requireAuthGuard],
    loadComponent: () => import("./order-detail.component").then((m) => m.OrderDetailComponent),
  },
];
```

## 6. Strictly Typed Non-Nullable Reactive Forms & Smart / Presentational Split

- **Typed Non-Nullable Reactive Forms:** Build all non-trivial and dynamic (`FormArray`) forms with `inject(NonNullableFormBuilder)` so `form.reset()` restores initial typed defaults instead of `null`, and attach pure `ValidatorFn`s with `getRawValue()` on submit.
- **Template-Driven Scope:** Reserve `[(ngModel)]` (or signal `model()`) strictly for trivial 1–2 field inputs, and **never mix `[(ngModel)]` and `formControlName`** on the same element. If reacting to `form.valueChanges`, bridge via `toSignal(...)` or pipe `takeUntilDestroyed()`.
- **Smart Container vs Presentational Split:** Smart route components inject stores, `HttpClient`, and `Router`; leaf Presentational components inject zero data services and communicate exclusively through `input()` and `output()`.

```ts
@Component({
  selector: "app-checkout-form",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input type="email" formControlName="email" />
      <button type="submit" [disabled]="form.invalid">Submit</button>
    </form>
  `,
})
export class CheckoutFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly submitted = output<{ readonly email: string }>();

  readonly form = this.fb.group({
    email: ["", [Validators.required, Validators.email]],
  });

  submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.submitted.emit(this.form.getRawValue());
  }
}
```

## 7. AngularJS 1.x vs Modern Angular Firewall & Strangler-Fig Migration (@angular/upgrade)

**Critical Anti-Hallucination Firewall:** AngularJS (1.x, JavaScript, EOL Dec 2021) and Modern Angular (2–19+, TypeScript) are completely different frameworks. Never emit `ng-app`, `ng-init`, `ng-controller`, `$scope`, `ng-repeat`, `ng-show`, or `$http` inside an `@angular/core` project, and never emit `@Component` / Signals inside a plain AngularJS 1.x bundle.

| Legacy AngularJS 1.x (`angular`)                | Modern Angular 18/19+ (`@angular/core`)                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------- |
| `angular.module("app", [])` + `ng-app`          | `bootstrapApplication(AppComponent, appConfig)`                         |
| `ng-controller` + `$scope`                      | Standalone `@Component` + `signal()` / `computed()`                     |
| `ng-model="vm.name"`                            | `[(ngModel)]`, `model()`, or `NonNullableFormBuilder` `formControlName` |
| `ng-repeat="x in items track by x.id"`          | `@for (x of items(); track x.id) { ... } @empty { ... }`                |
| `ng-if` / `ng-show` / `ng-hide`                 | `@if (cond()) { ... }` or `[hidden]="!cond()"`                          |
| `items \| filter:q \| orderBy:'name'`           | `computed(() => items().filter(...).toSorted(...))`                     |
| `$http.get(...)` / `$q`                         | `inject(HttpClient).get<T>(...)` + `provideHttpClient(withFetch())`     |
| `$routeProvider` (`ngRoute`) / `$stateProvider` | `provideRouter(routes, withComponentInputBinding())` + `loadComponent`  |

**Strangler-Fig Migration Strategy (`@angular/upgrade/static`):**

1. Prepare AngularJS 1.5–1.8 first: convert `$scope` controllers to `.component()` + `controllerAs`, adopt a module bundler, and introduce TypeScript incrementally.
2. Bootstrap a hybrid app via `UpgradeModule` from `@angular/upgrade/static` rather than freezing features for a risky big-bang rewrite.
3. Migrate **leaf-to-root**: build new and migrated leaf widgets as Modern Angular Standalone components, expose them to AngularJS via `downgradeComponent`, share services via `downgradeInjectable`, and remove AngularJS once the root route shell is migrated.

## 8. Legacy AngularJS 1.x Maintenance: .component() controllerAs, track by, ng-options & $sce

When maintaining an existing AngularJS 1.5–1.8 production codebase (before or during migration), apply these defensive rules across the full AngularJS 1.x surface:

- **`.component()` + `controllerAs` (Zero `$scope` Prototype Dot-Rule Bugs):** Never bind primitives directly onto nested `$scope` controllers (`$scope.query = ""`), where child scopes shadow parent properties. Use `.component("orderTable", { bindings: { orders: "<", onSelect: "&" }, controllerAs: "$ctrl", controller: OrderTableController })` with one-way `<` inputs and `&` event callbacks.
- **`$digest` Performance & Expressions (`ng-bind`, `ng-cloak`, `track by`, `{{ ::val }}`):** Prevent `{{ }}` flash on load with `ng-bind` or `ng-cloak`, keep `ng-repeat` tables fast with `track by order.id`, reduce watcher counts with one-time bindings (`{{ ::order.code }}`), and prefer `ng-if` (removes DOM and watchers) over `ng-show`/`ng-hide` (keeps watchers alive) for hidden heavy panels.
- **Selects (`ng-options`) & Forms (`novalidate`, `$valid`, `$submitted`):** Always bind `<select>` elements with `ng-options="item as item.label for item in $ctrl.items track by item.id"` instead of `ng-repeat` on `<option>` (which coerces values to strings). Always put `name="orderForm" novalidate ng-submit="orderForm.$valid && $ctrl.save()"` on forms, gate error messages on `$touched || orderForm.$submitted`, and debounce search inputs with `ng-model-options="{ debounce: 250 }"`.
- **`$http`, `$q`, `$timeout` & XSS Hygiene (`ngSanitize` + `$sce`):** Use AngularJS's `$http`, `$q`, and `$timeout` services instead of raw `setTimeout` + `$scope.$apply()` (which crashes with `$rootScope:inprog`). Never bypass `$sce` with `$sce.trustAsHtml(untrustedInput)`—include `ngSanitize` and render rich text via `ng-bind-html`.

```js
angular.module("ordersApp").component("orderTable", {
  bindings: {
    orders: "<",
    onSelect: "&",
  },
  controllerAs: "$ctrl",
  template: [
    "<table ng-cloak>",
    '  <tr ng-repeat="order in $ctrl.orders track by order.id">',
    "    <td>{{ ::order.code }}</td>",
    '    <td><button type="button" ng-click="$ctrl.onSelect({ orderId: order.id })">Open</button></td>',
    "  </tr>",
    "</table>",
  ].join("\n"),
});
```
