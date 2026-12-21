---
title: "Vue 3.5+ Best Practices (Directives, script setup, Slots, Router, Pinia & Transitions)"
category: framework
tags:
  [
    framework,
    vue,
    vue3,
    vuejs,
    composition-api,
    directives,
    slots,
    vue-router,
    pinia,
    typescript,
    frontend,
  ]
summary: "Comprehensive idiomatic Vue 3.5+ guide covering template directives (v-bind/v-if/v-show/keyed v-for), event & v-model modifiers, script setup macros & Options API translation, fallthrough attributes & scoped CSS, computed vs watch cleanup, typed defineSlots/KeepAlive/Teleport, lifecycle hooks/useTemplateRef/InjectionKey provide-inject, abortable HTTP & Vue Router 4+ guards, Pinia storeToRefs, and Transitions."
isCore: false
patterns:
  - patternName: Type-Based script setup Macros (defineProps / defineEmits / defineModel)
    classification: Vue Idiom
    problemSignals:
      [
        vue options api legacy data methods,
        untyped runtime defineProps array,
        manual modelValue update emit boilerplate in vue,
      ]
    whenToUse: 'Use `<script setup lang="ts">` with generic `defineProps<Props>()` (Vue 3.5+ reactive props destructure for defaults), typed `defineEmits<...>()` tuples, and `defineModel<T>()` for two-way bindings.'
    stopRule: Avoid mixing Options API and Composition API in the same component or mutating props directly inside child components.
  - patternName: Computed Derived State Over Watch Side-Effect Chains
    classification: Vue Idiom
    problemSignals:
      [
        vue watch mutating another ref,
        cascading watchEffect loops in vue,
        deriving filtered list inside watcher,
      ]
    whenToUse: Express all synchronous derived values with pure `computed(() => ...)` and reserve `watch` with explicit getter sources strictly for async I/O or DOM side effects.
    stopRule: Never mutate external reactive state inside a `computed` getter, and never use `watch` solely to mirror one ref into another.
  - patternName: Pinia Setup Stores with storeToRefs & Readonly Composables
    classification: Vue Idiom
    problemSignals:
      [
        destructuring pinia store breaking reactivity,
        vue composable returning reactive object that loses reactivity on destructure,
      ]
    whenToUse: Write Pinia stores in Setup syntax (`defineStore(id, () => ...)`) and destructure state/getters with `storeToRefs(store)` while destructuring actions directly; return `readonly(ref)` plus explicit actions from `use*` composables.
    stopRule: Keep local UI state (open modal, hover, draft input) inside the component instead of lifting ephemeral state into a global Pinia store.
  - patternName: "Template Directives Hygiene: Keyed v-for, v-if vs v-show & Safe Bindings"
    classification: Vue Idiom
    problemSignals:
      [
        "placing v-if and v-for on the same element in vue template",
        "missing or array index key on mutable reorderable vue v-for list",
        "rendering untrusted user HTML string with vue v-html directive XSS",
        "toggling heavy subtree frequently with v-if instead of v-show",
      ]
    whenToUse: 'Bind stable domain IDs (`:key="item.id"`) on `v-for` lists, never combine `v-if` and `v-for` on the same element (pre-filter with `computed()` or wrap in `<template v-for>`), choose `v-if` for conditional lazy mount/teardown vs `v-show` for high-frequency CSS visibility toggles, use object/array `:class` bindings and `<style scoped>`, and render user text with `{{ }}` rather than `v-html`.'
    stopRule: "Never pass unsanitized user or third-party HTML into `v-html`, and avoid deep `ref()` on massive immutable tables/charts where `shallowRef()` avoids proxy overhead."
  - patternName: "Event Modifiers, Semantic Form Inputs, v-model Modifiers & Scoped Fallthrough"
    classification: Vue Idiom
    problemSignals:
      [
        "div with @click instead of semantic button or form @submit.prevent",
        "manual event.preventDefault boilerplate or untyped input target value sync",
        "wrapper input component leaking fallthrough attributes onto outer wrapper div",
        "unscoped global CSS leaking across Vue Single-File Components",
      ]
    whenToUse: 'Handle submissions with semantic `<form @submit.prevent="onSubmit">`, `<button type="submit">`, `<label for>`, declarative event modifiers (`.prevent`, `.stop`, `.once`, `@keydown.enter`), and `v-model` modifiers (`.trim`, `.number`, `.lazy`) or `defineModel<T>()`, forward fallthrough attributes cleanly on wrapped inputs via `defineOptions({ inheritAttrs: false })` + `v-bind="$attrs"`, and isolate styles with `<style scoped>`.'
    stopRule: "Do not abuse `:deep()` selectors inside `<style scoped>` to reach into third-party or child component internals when props, CSS custom properties, or slots solve the customization cleanly."
  - patternName: "Typed Slots (defineSlots), Dynamic Components, KeepAlive & Teleport"
    classification: Vue Idiom
    problemSignals:
      [
        "passing HTML strings or bloated config props instead of Vue named or scoped slots",
        "storing dynamic component definition inside deep ref instead of shallowRef",
        "unbounded KeepAlive caching every dynamic view without max or include",
        "rendering modal dialog or toast trapped inside parent overflow hidden z-index",
      ]
    whenToUse: 'Compose flexible layouts with default, named (`#header`), and typed scoped slots (`defineSlots<...>()`), store dynamic `<component :is="..." />` component definitions in `shallowRef` (or `markRaw`), bound `<KeepAlive :max="5" :include="[...]">` with `onActivated` / `onDeactivated` hooks, and portal modals, drawers, and toasts via `<Teleport to="body">`.'
    stopRule: "Never wrap `<KeepAlive>` around every route or tab unconditionally without `include` or `:max` bounds—cached component trees retain memory and watchers."
  - patternName: "Lifecycle Cleanup, useTemplateRef & Typed InjectionKey Provide/Inject"
    classification: Vue Idiom
    problemSignals:
      [
        "registering Vue onMounted or onUnmounted lifecycle hook after await",
        "window event listener interval or observer leak missing onUnmounted cleanup",
        "untyped string provide inject collisions or prop drilling through 5 Vue layers",
        "legacy Options API mounted created this.$refs mixed into Vue 3 component",
      ]
    whenToUse: "Register lifecycle hooks (`onMounted`, `onUpdated`, `onUnmounted`) synchronously inside `<script setup>` and tear down timers, DOM listeners, and observers in `onUnmounted`, access DOM/child refs via Vue 3.5+ `useTemplateRef<HTMLElement>('name')`, and share subtree context via a typed `InjectionKey<T>` (`Symbol()`) with `readonly()` state plus explicit updater functions."
    stopRule: "Do not use `provide` / `inject` as an untyped global service locator with bare string keys—wrap each `InjectionKey<T>` in a dedicated `use*Context()` helper that throws a clear error when missing."
  - patternName: "Abortable Async HTTP, Lazy Vue Router Guards & Accessible Transitions"
    classification: Vue Idiom
    problemSignals:
      [
        "unhandled race condition fetch inside Vue onMounted or watch without AbortController",
        "eagerly importing all Vue Router page views into initial main bundle",
        "legacy 3-argument next() callback inside Vue Router navigation guard",
        "TransitionGroup items missing stable keys or animating layout-thrashing CSS properties",
      ]
    whenToUse: "Cancel stale HTTP fetches on param changes and unmount using `AbortController` (`onWatcherCleanup` / `onUnmounted`) with explicit loading/error/data state, lazy-load Vue Router views (`component: () => import(...)`), persist shareable filters/pagination in `route.query`, return `true | false | RouteLocationRaw` from `router.beforeEach` guards (never legacy `next()`), and animate `transform`/`opacity` in `<Transition>` and keyed `<TransitionGroup>` respecting `prefers-reduced-motion`."
    stopRule: 'Never use `<a href="/path">` for internal SPA navigation (use `<RouterLink>`), and never call the deprecated 3rd `next` argument in Vue Router 4+ navigation guards.'
---

# Vue 3.5+ Best Practices (Directives, script setup, Slots, Router, Pinia & Transitions)

Grounded in the complete Vue curriculum (interpolation, directives, `v-bind`, `v-if`/`v-show`, `v-for`, events & modifiers, form inputs & `v-model`, SFCs, props, emits, fallthrough attributes, scoped CSS, slots, dynamic components, `<KeepAlive>`, `<Teleport>`, HTTP, lifecycle hooks, `provide`/`inject`, Vue Router, Pinia, and `<Transition>`/`<TransitionGroup>`) and modern **Vue 3.5+ (`vuejs.org`)**. Idiomatic Vue 3 uses **`<script setup lang="ts">`, pure `computed` graphs, focused `use*` composables, and Pinia Setup stores**.

## 1. Declarative Templates & Directives (v-bind, v-if vs v-show, Keyed v-for & Safe Interpolation)

- **Safe Interpolation (`{{ }}` vs `v-html`):** Always render untrusted or user-supplied text via `{{ text }}`. Never pass unsanitized HTML strings into `v-html` (direct XSS vector).
- **Dynamic Attributes & CSS Binding (`v-bind` / `:`):** Prefer object and array `:class="{ active: isActive, disabled: isDisabled }"` bindings over string concatenation.
- **`v-if` vs `v-show`:** Use `v-if` / `v-else-if` / `v-else` when a branch is rarely toggled or expensive to mount (it lazily creates/destroys DOM and child watchers). Use `v-show` (CSS `display: none`) when toggling visibility frequently.
- **Keyed `v-for` & Zero `v-if` + `v-for` Collision:** Always bind a stable domain ID (`:key="order.id"`)—never array `index` on reorderable/mutable lists. **Never place `v-if` and `v-for` on the same element**; pre-filter inside `computed()` (or wrap with `<template v-for>`).
- **Large Immutable Datasets:** Use `shallowRef<readonly Row[]>([])` for large read-only tables, charts, or AST nodes to avoid deep recursive Proxy overhead.

## 2. Events, Event Modifiers, Semantic Form Inputs & v-model Modifiers

- **Declarative Event Modifiers:** Use semantic `<form @submit.prevent="handleSubmit">`, `<button type="submit">`, and `<label for="email">` instead of `<div @click>` or manual `event.preventDefault()` boilerplate. Leverage `.stop`, `.once`, `.self`, `.passive`, and key modifiers (`@keydown.enter`, `@keydown.esc`).
- **Form Inputs & `v-model` Modifiers:** Bind `<input>`, `<textarea>`, checkboxes (boolean or value array), radio buttons, and `<select>` with `v-model` plus `.trim`, `.number`, or `.lazy` modifiers as appropriate.
- **Two-Way Component Binding:** Use Vue 3.4+ `defineModel<T>()` instead of manual `modelValue` prop + `update:modelValue` emit wiring.

```vue
<script setup lang="ts">
interface SearchFieldProps {
  readonly label: string;
  readonly placeholder?: string;
}

const { label, placeholder = "Search..." } = defineProps<SearchFieldProps>();
const query = defineModel<string>({ required: true });
const emit = defineEmits<{
  submit: [normalizedQuery: string];
}>();

function handleSubmit(): void {
  emit("submit", query.value.trim());
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <label for="search-input">{{ label }}</label>
    <input id="search-input" v-model.trim="query" :placeholder="placeholder" />
    <button type="submit">Search</button>
  </form>
</template>
```

## 3. Single-File Components, script setup Macros, Fallthrough Attributes & Scoped Styling

- **Pure Type-Based `<script setup lang="ts">` Macros:** Declare props with `defineProps<Props>()` (using Vue 3.5+ reactive destructuring for defaults), typed `defineEmits<...>()`, and never mutate props inside child components (one-way data flow).
- **Options API -> `<script setup lang="ts">` Translation:** Tutorials often introduce Vue via Options API; translate every new SFC cleanly to Composition API:

| Legacy Options API                     | Idiomatic Vue 3.5+ `<script setup lang="ts">`                   |
| -------------------------------------- | --------------------------------------------------------------- |
| `data() { return { count: 0 }; }`      | `const count = ref(0);`                                         |
| `computed: { doubled() { ... } }`      | `const doubled = computed(() => count.value * 2);`              |
| `methods: { save() { ... } }`          | `function save(): void { ... }`                                 |
| `props: ["title"]` / `this.$emit(...)` | `const { title } = defineProps<Props>()` / `defineEmits<...>()` |
| `mounted()` / `unmounted()`            | `onMounted(() => ...)` / `onUnmounted(() => ...)`               |
| `this.$refs.inputEl`                   | `const inputEl = useTemplateRef<HTMLInputElement>("inputEl")`   |

- **Fallthrough Attributes & `<style scoped>`:** When wrapping a native `<input>` or `<button>` inside an outer `<div>`, disable root attribute inheritance via `defineOptions({ inheritAttrs: false })` and bind `v-bind="$attrs"` directly onto the inner native control. Scope styles with `<style scoped>` (or CSS Modules `<style module>`) and prefer props/CSS custom properties over brittle `:deep()` selectors.

## 4. Reactivity Core: ref Over reactive Traps, computed Over watch & Watcher Cleanup

- **Prefer `ref()` Over `reactive()`:** Reassigning or destructuring a `reactive({})` object silently severs reactivity. Use `ref()` for primitives and replaceable objects so `.value` assignment stays reactive everywhere.
- **Derive Synchronously with `computed`:** Never mirror one ref into another inside `watch(...)`:

```ts
const activeUsers = computed(() => users.value.filter((user) => user.isActive));
```

- **Reserve `watch` for Async / Imperative Side Effects:** Use explicit getter sources (`watch(() => userId.value, ...)`) and cancel in-flight work using `onWatcherCleanup(...)` (Vue 3.5+) or the `onCleanup` callback.

## 5. Slots (v-slot), Typed Scoped Slots (defineSlots), Dynamic Components, KeepAlive & Teleport

- **Named & Typed Scoped Slots (`defineSlots`):** Prefer default, named (`#header`, `#footer`), and scoped slots over passing HTML strings or bloated config objects. Type scoped slot props explicitly with `defineSlots<{ row(props: { readonly item: Order }): unknown }>()`.
- **Dynamic Components (`<component :is>`) & Bounded `<KeepAlive>`:** Store active dynamic component definitions in `shallowRef<Component>(OverviewTab)` (never deep `ref()`, which triggers a Vue performance warning). Bound `<KeepAlive :max="5" :include="['OverviewTab', 'DraftFormTab']">` and handle cache re-entry with `onActivated` / `onDeactivated`.
- **`<Teleport>` for Modals & Toasts:** Render dialogs, popovers, and notifications outside parent `overflow: hidden` and `z-index` stacking contexts using `<Teleport to="body">`.

```vue
<script setup lang="ts">
interface OrderRow {
  readonly id: string;
  readonly total: number;
}

defineProps<{ readonly orders: readonly OrderRow[] }>();
defineSlots<{
  header?(): unknown;
  row(props: { readonly order: OrderRow }): unknown;
}>();
</script>

<template>
  <section>
    <header><slot name="header" /></header>
    <ul>
      <li v-for="order in orders" :key="order.id">
        <slot name="row" :order="order" />
      </li>
    </ul>
  </section>
</template>
```

## 6. Lifecycle Hooks, useTemplateRef, Typed Provide/Inject & Readonly Composables

- **Synchronous Lifecycle Registration & Cleanup:** Always register `onMounted`, `onUpdated`, and `onUnmounted` synchronously inside `<script setup>` (never after an `await`), and remove every DOM listener, interval, or `ResizeObserver` in `onUnmounted`.
- **Typed Template Refs (`useTemplateRef`):** Use Vue 3.5+ `const searchInput = useTemplateRef<HTMLInputElement>("searchInput")` instead of matching bare `ref(null)` variable names to template `ref="..."` attributes.
- **Typed `provide` / `inject` (`InjectionKey<T>`):** Avoid prop drilling across deep subtrees by exporting a `Symbol()` typed with `InjectionKey<T>`, providing `readonly(state)` + explicit mutator functions, and reading via a helper composable (`useWorkspaceContext()`) that throws a clear error when missing.
- **Readonly `use*` Composables:** Return plain `ref`s wrapped with `readonly(...)` plus explicit actions (never raw `reactive({...})`) so callers can destructure freely without losing reactivity.

```ts
export function useOrderDraft() {
  const items = ref<readonly OrderItem[]>([]);
  const totalCount = computed(() => items.value.length);

  function appendItem(item: OrderItem): void {
    items.value = [...items.value, item];
  }

  return {
    items: readonly(items),
    totalCount,
    appendItem,
  };
}
```

## 7. Abortable Async HTTP Fetching & Vue Router 4+ (Lazy Views, URL State & Return Guards)

- **Abortable HTTP Composables:** Never fire an uncancellable `fetch` inside `onMounted` or `watch` without handling race conditions and errors. Pair every request with `AbortController` + `onWatcherCleanup` / `onUnmounted` and model outcomes explicitly (`idle` | `loading` | `ready` | `error`).
- **Lazy Vue Router Views & URL State:** Use `<RouterLink>` (never `<a href>`) for internal navigation, code-split route views via `component: () => import("./views/OrdersView.vue")`, pass route params cleanly via `props: true`, and persist shareable filters, tabs, and pagination in `route.query`.
- **Modern Return-Based Navigation Guards:** In Vue Router 4+, return `true`, `false`, or a route location (`{ name: "login" }`) from `router.beforeEach`—never use the deprecated 3-argument `next()` callback.

```ts
router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: "login", query: { redirect: to.fullPath } };
  }
  return true;
});
```

## 8. Pinia Setup Stores (storeToRefs), Transitions & Vite Production Build Hygiene

- **Pinia Setup Stores & `storeToRefs`:** Author stores with `defineStore("cart", () => { ... })`. Always destructure reactive state/getters via `storeToRefs(store)` and actions directly; keep ephemeral UI state (open modal, draft input) local to components:

```ts
const cartStore = useCartStore();
const { items, totalPrice } = storeToRefs(cartStore);
const { addItem, clearCart } = cartStore;
```

- **Accessible `<Transition>` & Keyed `<TransitionGroup>`:** Animate GPU-friendly `transform` and `opacity` properties, provide unique `:key` attributes on every `<TransitionGroup>` child, use `mode="out-in"` when swapping single views, and disable motion under `@media (prefers-reduced-motion: reduce)`.
- **Vite Production Build Discipline:** Prefer local component imports inside `<script setup>` (tree-shakeable) over global `app.component(...)` registration, lazy-load heavy below-the-fold widgets with `defineAsyncComponent(() => import("./HeavyChart.vue"))`, and run `vue-tsc --noEmit` in CI before `vite build`.
