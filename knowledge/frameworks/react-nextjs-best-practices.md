---
title: React 19 & Next.js Best Practices (Core JSX, Hooks, Routing, Styling & App Router)
category: framework
tags: [framework, react, nextjs, jsx, hooks, router, forms, css-modules, rsc, typescript, frontend]
summary: Comprehensive idiomatic React 19+ & Next.js guide covering JSX purity/keys/conditionals, useState/useReducer/useRef, external-only useEffect cleanup, useContext/Custom Hooks/memoization, forms/router/CSS Modules, and RSC/Server Actions.
isCore: false
patterns:
  - patternName: Server Components by Default with Leaf Client Boundaries
    classification: React / Next.js Idiom
    problemSignals:
      [
        use client on every nextjs page,
        fetching database data in react useEffect,
        bloated client js bundle in nextjs,
      ]
    whenToUse: 'Keep Next.js App Router pages and layouts as React Server Components fetching data directly on the server, pushing `"use client"` down to the smallest interactive leaf components.'
    stopRule: "Never pass non-serializable functions or class instances across the Server-to-Client boundary; pass plain data or render Server Components as `children` slots inside Client wrappers."
  - patternName: Derive State During Render (No useEffect State Sync)
    classification: React / Next.js Idiom
    problemSignals:
      [
        react useEffect calling setState for derived value,
        syncing props to state in useEffect,
        triggering form submit inside useEffect,
      ]
    whenToUse: "Compute derived values inline during render and execute user-triggered side effects directly inside event handlers—reserving `useEffect` exclusively for synchronizing with external non-React systems with cleanup."
    stopRule: "Only add `useMemo` or `useCallback` when profiling proves an expensive computation or referential identity is required by a memoized child/effect dependency."
  - patternName: Validated Server Actions & Discriminated Result Unions
    classification: React / Next.js Idiom
    problemSignals:
      [
        unvalidated nextjs server action input,
        missing auth check inside server action,
        throwing raw error to client ui,
      ]
    whenToUse: "Treat every Next.js Server Action and Route Handler as a public HTTP endpoint—authenticate the session, parse inputs via Zod, and return a typed discriminated result union (`ok` vs `error`)."
    stopRule: "Never rely on client-side form validation or hidden UI buttons as security boundaries."
  - patternName: JSX Purity, Stable List Keys & Safe Conditional Rendering
    classification: React / Next.js Idiom
    problemSignals:
      [
        using array index key on dynamic reorderable react list,
        numeric 0 leaked into DOM by count && Component in JSX,
        declaring nested child component function inside parent render,
        mutating array or object state in place before setState,
      ]
    whenToUse: 'Keep render functions pure with immutable ES6 updates (`[...items, next]`), bind stable domain IDs (`key={item.id}`) on `.map()` lists rather than array indices or `Math.random()`, write explicit boolean conditionals (`items.length > 0 ? <List /> : null` instead of `items.length && <List />`, which renders `"0"`), and define every child component at module scope rather than inside another component''s render body.'
    stopRule: "Use array index keys only for static, fixed-order display lists that lack domain IDs and never reorder, filter, or hold local input state."
  - patternName: Functional State Updates, useReducer State Machines & useRef Non-Render State
    classification: React / Next.js Idiom
    problemSignals:
      [
        stale closure bug calling setCount(count + 1) multiple times or in async callback,
        coupled useState booleans transitioning together,
        storing timer id or DOM handle in useState causing extra re-renders,
        legacy react class component lifecycle boilerplate,
      ]
    whenToUse: "Use functional state updaters (`setCount((prev) => prev + 1)`) whenever next state depends on prior state, consolidate multi-field coupled transitions into `useReducer` with Discriminated Union actions, store non-visual mutable values (DOM elements, timer IDs, `AbortController`) in `useRef`, and author all new components as functions + Hooks (reserving class components strictly for `componentDidCatch` Error Boundaries)."
    stopRule: "Do not introduce `useReducer` ceremony for 1–2 independent primitive state values where `useState` is clear."
  - patternName: External-Only useEffect Synchronization, Cleanup & key-Based State Reset
    classification: React / Next.js Idiom
    problemSignals:
      [
        missing AbortController or subscription cleanup in react useEffect,
        infinite re-render loop from unstable object or function in useEffect dependency array,
        suppressing react-hooks exhaustive-deps warning,
        resetting child form state inside useEffect when prop id changes,
      ]
    whenToUse: "Reserve `useEffect` strictly for synchronizing with external non-React systems (DOM observers, WebSockets, timers, imperative SDKs), always return an idempotent cleanup function (`controller.abort()`, `clearInterval`, `unsubscribe`), satisfy `exhaustive-deps` honestly, and reset a child component's state on entity switches via `<EditForm key={user.id} />` instead of an effect calling `setState`."
    stopRule: "Never execute user-triggered mutations (POST requests, form submissions, button analytics) inside `useEffect`—run them directly inside the event handler."
  - patternName: Focused Contexts (useContext), Custom Hooks & Measured Memoization
    classification: React / Next.js Idiom
    problemSignals:
      [
        giant monolithic React Context re-rendering entire app on every keystroke,
        prop drilling theme auth or locale through 5 intermediate layers,
        wrapping every trivial variable and callback in useMemo and useCallback,
        copy-pasting stateful subscription hook logic across components,
      ]
    whenToUse: "Split low-frequency global concerns (auth, theme, locale) and separate state from dispatchers in focused React Contexts wrapped by typed `use*` Custom Hooks, extract reusable stateful/subscription logic into single-purpose `use*` Custom Hooks, and apply `React.memo` + `useMemo` + `useCallback` only when profiling proves render cost or when stabilizing references for memoized children/effects."
    stopRule: "Never put high-frequency server caches or per-keystroke form state into a top-level React Context Provider."
  - patternName: Accessible Forms, URL-Driven Router State & Scoped CSS Styling
    classification: React / Next.js Idiom
    problemSignals:
      [
        div with onClick instead of semantic button or form onSubmit,
        storing pagination filter or active tab only in useState breaking shareable links,
        unscoped global CSS class name collisions across react components,
        dangerouslySetInnerHTML with unsanitized user HTML XSS,
      ]
    whenToUse: 'Handle submissions with semantic `<form onSubmit={...}>`, `<button type="submit">`, and `<label htmlFor>` (preferring native `FormData` or React 19 `useActionState` over per-keystroke controlled `useState` unless live formatting requires it), persist shareable filters/tabs/pagination in Router URL search params (`useSearchParams`) with lazy code-split routes (`React.lazy` + `<Suspense>`), scope styles via CSS/Sass Modules (`*.module.css`) or utility classes, and ban `dangerouslySetInnerHTML` on untrusted strings.'
    stopRule: "Do not turn every 6-field form into 6 controlled `useState` hooks when uncontrolled inputs + `FormData` on submit avoid unnecessary re-renders."
---

# React 19 & Next.js Best Practices (Core JSX, Hooks, Routing, Styling & App Router)

Grounded in the complete React curriculum (ES6 foundations, JSX, functional components, props, events, conditionals, lists/keys, forms, React Router, memoization, CSS/Sass Modules, and all core & custom Hooks), `react.dev`, and Next.js App Router standards. Idiomatic React keeps **renders pure, derived state out of `useEffect`, `"use client"` at interactive leaves, and server mutations strictly validated**.

## 1. ES6 Immutability, JSX Purity, Lists (Stable Keys) & Safe Conditionals

- **Pure Renders & Immutable ES6 Updates:** Never mutate props, arrays, or state objects in place (`items.push(...)` breaks React's `Object.is` bailout). Update via spread/non-mutating transforms (`[...items, next]`, `items.filter(...)`, `{ ...draft, name }`).
- **Never Nest Component Definitions Inside Render:** Declaring `function Row() { ... }` inside a parent component creates a brand-new component identity on every render, destroying child DOM nodes and resetting local state. Always define components at module scope.
- **Stable List `key`s:** Bind a stable domain ID (`key={order.id}`) on `.map()` lists—never use array `index` on lists that can insert, delete, filter, or reorder, and never use `Math.random()`.
- **Safe Conditional Rendering (Zero `"0"` DOM Leak):** Writing `{items.length && <OrderList items={items} />}` renders the literal text `"0"` when `items` is empty. Always coerce to a boolean or use a ternary: `{items.length > 0 ? <OrderList items={items} /> : null}`.
- **Typed Props & Composition:** Model mutually exclusive component props as **Discriminated Unions** instead of 8 optional boolean flags (`isPrimary?`, `isDanger?`, `isLoading?`), and prefer `children` composition over deep prop drilling.

## 2. Derive State During Render — Stop Abusing `useEffect`

The #1 React AI slop pattern is duplicating state with `useState` + `useEffect` instead of computing during render.

```tsx
// Anti-pattern: redundant state + effect causing extra render & stale frame
function FilteredUsers({ users, query }: { users: readonly User[]; query: string }) {
  const [filtered, setFiltered] = useState<readonly User[]>([]);
  useEffect(() => {
    setFiltered(users.filter((user) => user.name.includes(query)));
  }, [users, query]);
  return <UserList users={filtered} />;
}

// Idiomatic React: derive directly during render
function FilteredUsers({ users, query }: { users: readonly User[]; query: string }) {
  const normalizedQuery = query.trim().toLowerCase();
  const filteredUsers = users.filter((user) => user.name.toLowerCase().includes(normalizedQuery));
  return <UserList users={filteredUsers} />;
}
```

## 3. State Hooks: Functional `useState`, `useReducer` & `useRef`

- **Functional `useState` Updaters & Lazy Init:** Use `setCount((prev) => prev + 1)` whenever next state depends on previous state (prevents stale closures in batched or async callbacks), and pass an initializer function `useState(() => loadInitialDraft())` so expensive reads execute only once on mount.
- **`useReducer` for Coupled State Machines:** When 3+ state fields transition together (e.g., `idle | submitting | success | error`), replace scattered `useState` flags with `useReducer` over a Discriminated Union `State` and `Action` type.
- **`useRef` for Non-Render Mutable Handles:** Store DOM element refs (`inputRef.current?.focus()`), interval IDs, and `AbortController` instances in `useRef` rather than `useState` so updates never trigger unnecessary re-renders. In React 19, accept `ref` directly as a normal prop instead of wrapping components in `forwardRef`.
- **Functional Components Over Legacy Classes:** Write all UI as functional components + Hooks; reserve class components strictly for `componentDidCatch` Error Boundaries when not using a boundary helper.

## 4. External-Only `useEffect` Synchronization, Cleanup & `key` Resets

- **External Systems Only:** Reserve `useEffect` strictly for synchronizing with non-React systems (DOM listeners, `IntersectionObserver`, WebSockets, timers, third-party imperative SDKs). Never trigger user-initiated mutations (POST requests, form submits) inside `useEffect`—run them inside `onClick`/`onSubmit` event handlers.
- **Always Return Idempotent Cleanup & Obey `exhaustive-deps`:** Cancel in-flight fetches with `AbortController`, clear timers, and unsubscribe listeners in the cleanup function so React StrictMode double-invocation remains leak-free. Never silence `react-hooks/exhaustive-deps`.
- **Reset State With `key`:** When switching entities (e.g., selecting a different user in a profile editor), reset local form state cleanly with `<ProfileForm key={user.id} user={user} />` instead of a `useEffect` calling `setState`.

## 5. Context (`useContext`), Custom Hooks & Measured Memoization (`memo` / `useMemo` / `useCallback`)

- **Focused Contexts:** Use `useContext` for low-frequency cross-cutting concerns (theme, locale, authenticated session). Split state and dispatch into separate contexts (or narrow providers) and wrap access in a typed Custom Hook (`useTheme()`) that throws a clear error if used outside its Provider.
- **Single-Purpose Custom Hooks (`use*`):** Extract reusable stateful or external-store logic (`useMediaQuery`, `useDebouncedValue`, `useOnlineStatus` via `useSyncExternalStore`) into clean `use*` hooks obeying the Rules of Hooks (call only at top level of React functions/hooks, never inside conditions or loops).
- **Measured Memoization:** Do not wrap every trivial expression in `useMemo` or every inline handler in `useCallback`. Apply `React.memo`, `useMemo`, and `useCallback` selectively when profiling proves an expensive subtree/calculation or when preserving referential equality for a memoized child or effect dependency.

## 6. Accessible Forms, Client Routing (URL State) & Scoped CSS / Sass Modules

- **Semantic Events & Forms:** Use `<button type="button">` / `<form onSubmit={...}>` with `<label htmlFor>` (never clickable `<div>`s). Prefer uncontrolled inputs read via `new FormData(event.currentTarget)` (or React 19 `useActionState`) over per-keystroke controlled `useState` unless live formatting/masking requires controlled state.
- **Router & URL-Driven State:** Store shareable filters, search queries, pagination, and active tabs in URL search params (`useSearchParams` in React Router / Next.js) rather than ephemeral `useState` so back/forward navigation and deep links work cleanly. Split heavy routes with `React.lazy` + `<Suspense>`.
- **Scoped Styling:** Use CSS/Sass Modules (`Button.module.css` / `.module.scss`) or utility CSS classes so styles stay locally scoped and avoid runtime style-injection overhead or global class collisions.

## 7. Next.js App Router: Server Components First, `"use client"` at Interactive Leaves

- Keep layouts, pages, and data-loading containers as **Server Components**—fetch data directly on the server without exposing secrets or shipping heavy libraries to the browser.
- Extract only interactive controls (buttons, forms, tabs) into small `"use client"` leaf files.
- Compose Server Components inside Client layout wrappers via the `children: ReactNode` slot prop so server subtrees stay zero-JS on the client.

## 8. Validated Server Actions, Suspense / Error Boundaries & XSS Hygiene

```ts
"use server";

const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(120),
});

export type CreateNoteResult =
  | { readonly status: "created"; readonly noteId: string }
  | { readonly status: "error"; readonly message: string };

export async function createNote(rawInput: unknown): Promise<CreateNoteResult> {
  const session = await requireAuthenticatedSession();
  const parsed = createNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { status: "error", message: "Title must be between 1 and 120 characters." };
  }

  const note = await noteRepository.create({ ownerId: session.userId, title: parsed.data.title });
  revalidatePath("/notes");
  return { status: "created", noteId: note.id };
}
```

- Wrap async data boundaries with `<Suspense fallback={...}>` and an Error Boundary (`error.tsx` in Next.js) so isolated failures degrade gracefully.
- Rely on JSX's automatic text escaping; **never** pass untrusted user HTML into `dangerouslySetInnerHTML` or unvalidated `javascript:` URLs into `<a href>`.
