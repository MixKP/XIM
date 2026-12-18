---
title: Vue 3 Best Practices (Composition API, script setup & Pinia)
category: framework
tags: [framework, vue, vue3, composition-api, pinia, typescript, frontend]
summary: "Deep idiomatic Vue 3.5+ guide covering script setup, type-based defineProps/defineEmits/defineModel, computed over watch, composables, and Pinia storeToRefs."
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
---

# Vue 3 Best Practices (Modern Vue 3.5+ Composition API)

Idiomatic Vue 3 uses **`<script setup lang="ts">`, declarative `computed` graphs, focused `use*` composables, and Pinia Setup stores**—never legacy Vue 2 Options API or imperative watcher chains.

## 1. `<script setup lang="ts">` + Type-Based Macros & `defineModel`

Use Vue 3.5+ reactive props destructuring for clean defaults and `defineModel` for two-way bindings instead of manual `modelValue` + `update:modelValue` boilerplate.

```vue
<!-- Anti-pattern: runtime untyped props + manual v-model wiring -->
<script lang="ts">
export default {
  props: ["title", "modelValue"],
  emits: ["update:modelValue"],
  methods: {
    onInput(e: Event) {
      this.$emit("update:modelValue", (e.target as HTMLInputElement).value);
    },
  },
};
</script>

<!-- Idiomatic Vue 3.5+: pure type-based macros + defineModel -->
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
```

## 2. `computed` Over `watch` for Derived State

AI frequently writes `watch(items, () => { filtered.value = ... })`, creating redundant renders and subtle update loops. Derive state declaratively with `computed`:

```ts
// Anti-pattern: watcher syncing derived state
const activeUsers = ref<User[]>([]);
watch(users, (nextUsers) => {
  activeUsers.value = nextUsers.filter((user) => user.isActive);
});

// Idiomatic Vue: pure computed derivation
const activeUsers = computed(() => users.value.filter((user) => user.isActive));
```

Reserve `watch(() => source.value, async (next, _prev, onCleanup) => ...)` strictly for async fetches, timers, or imperative DOM/browser APIs—and cancel stale async requests via `onCleanup` + `AbortController`.

## 3. Composables (`composables/use-*.ts`) & Reactivity Preservation

- Always return plain `ref`s (wrapped with `readonly(...)` when mutation belongs inside the composable) rather than a `reactive({...})` object, so callers can safely destructure without losing reactivity:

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

- Register lifecycle hooks (`onMounted`, `onUnmounted`) synchronously inside `setup`—never after an `await`.

## 4. Pinia Setup Stores & `storeToRefs`

- Prefer Setup stores (`defineStore("cart", () => { ... })`) for full TypeScript inference and composable reuse.
- **Never** destructure reactive state directly from a store (`const { items } = useCartStore()` breaks reactivity). Always use:

  ```ts
  const cartStore = useCartStore();
  const { items, totalPrice } = storeToRefs(cartStore);
  const { addItem, clearCart } = cartStore;
  ```

## 5. Template Discipline & Performance

- Always bind a stable unique `:key="item.id"` on `v-for` (never array `index` for mutable lists).
- **Never** place `v-if` and `v-for` on the same element—filter the list in a `computed` property first.
- Use `shallowRef` for large immutable datasets (charts, tables, AST nodes) to avoid deep proxy overhead.
