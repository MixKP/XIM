---
title: TypeScript Best Practices (Idiomatic Type-System Discipline)
category: language
tags: [language, typescript, type-system, discriminated-union, zod, satisfies, pstack]
summary: Deep idiomatic TypeScript 5.x/6.x guide grounded in pstack type-system discipline—making illegal states unrepresentable with zero unsafe casts.
isCore: false
patterns:
  - patternName: Discriminated Unions & Exhaustive never Check
    classification: TypeScript Idiom
    problemSignals:
      [
        typescript optional field bag,
        boolean flag state soup,
        missing switch case at compile time,
        illegal state representable in ts,
      ]
    whenToUse: Model mutually exclusive states or configuration modes as a union with a literal discriminant (kind, status, or mode) and exhaustively narrow with switch plus never checks.
    stopRule: Use a single flat interface when all fields are genuinely independent and every combination is valid.
  - patternName: Boundary Schema Narrowing (No as / No ! / No any)
    classification: TypeScript Idiom
    problemSignals:
      [
        unsafe as type assertion,
        non-null bang operator on external data,
        any escape hatch in typescript,
        untrusted json parse cast,
      ]
    whenToUse: Treat all external input (JSON, HTTP, env, CLI args) as unknown and narrow it once at the boundary via a runtime schema (Zod) or user-defined type predicate (value is T).
    stopRule: Reserve `as const` strictly for literal narrowing; never silence compiler errors with `as Type`, `as unknown as Type`, or `@ts-ignore`.
  - patternName: Branded Primitives & satisfies Literals
    classification: TypeScript Idiom
    problemSignals:
      [
        mixing up string ids like userId and orderId,
        widening literal object config types,
        duplicating interface and runtime schema,
      ]
    whenToUse: Brand semantically distinct primitives to prevent argument swaps, validate config literals with `satisfies` without widening, and derive union types from `as const` tuples or runtime schemas.
    stopRule: Skip branding for internal single-file locals where confusion between primitives is impossible.
---

# TypeScript Best Practices (Idiomatic Type-System Discipline)

Core philosophy (aligned with `pstack/skills/typescript-best-practices` & _Effective TypeScript_): **A wrong program should not compile.** Every `any`, `as Type`, `!`, or `@ts-ignore` turns a compile-time guarantee into a silent runtime crash.

## 1. Discriminated Unions Over Optional-Field Bags

Never model mutually exclusive states with bags of optional properties (`?`) and booleans—that lets contradictory states compile (`isLoading: true` and `error: new Error()` simultaneously).

```ts
// Anti-pattern: optional-field bag allows impossible states
interface FetchState<T> {
  isLoading: boolean;
  data?: T;
  error?: string;
}

// Idiomatic TypeScript: illegal states are unrepresentable
type FetchState<T> =
  | { readonly status: "loading" }
  | { readonly status: "success"; readonly value: T }
  | { readonly status: "error"; readonly message: string };

function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`);
}

function renderStatus<T>(state: FetchState<T>): string {
  switch (state.status) {
    case "loading":
      return "Loading...";
    case "success":
      return "Loaded";
    case "error":
      return state.message;
    default:
      return assertNever(state);
  }
}
```

## 2. Zero Unsafe Assertions (`any`, `as Type`, `!`) — Use the Narrowing Hierarchy

Always narrow `unknown` in this order:

1. Literal discriminant `switch` (`state.status`)
2. Built-in guards (`typeof`, `in`, `Array.isArray`, `instanceof`)
3. Boundary schema parsing (`zod` / `z.discriminatedUnion`)
4. User-defined type predicates (`function isRecord(v: unknown): v is Record<string, unknown>`)

```ts
// Anti-pattern: lying to the compiler
const config = JSON.parse(rawText) as AppConfig;

// Idiomatic TypeScript: parse once at the boundary
const appConfigSchema = z.object({ port: z.number().int().positive() });
type AppConfig = z.infer<typeof appConfigSchema>;
const config: AppConfig = appConfigSchema.parse(JSON.parse(rawText));
```

## 3. Single Source of Truth (`as const`, `z.infer`, `satisfies`)

Never maintain parallel string unions and runtime arrays by hand—derive the type from one authoritative value, and validate literal maps with `satisfies` so narrow literal types are preserved.

```ts
export const ROLES = ["admin", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const ROLE_PERMISSIONS = {
  admin: ["read", "write", "delete"],
  editor: ["read", "write"],
  viewer: ["read"],
} satisfies Record<Role, readonly string[]>;
```

## 4. Branded Primitives & Constructive Non-Empty Types

Prevent swapping structurally identical primitives (`UserId` vs `OrderId`) and model non-empty lists structurally rather than relying on runtime `!` checks.

```ts
type Brand<T, Label extends string> = T & { readonly __brand: Label };
type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;
type NonEmptyList<T> = readonly [T, ...T[]];
```

## 5. `readonly` by Default & Structural Simplicity Over Java-in-TS

- Mark interface properties and array parameters `readonly` by default; make mutation explicit.
- Prefer plain typed modules/functions and union types over ceremonial Java-style class hierarchies (`AbstractManagerImpl`) unless encapsulating real boundary state or strategy polymorphism.
- Use `catch (error: unknown)` and narrow explicitly; enable `"strict": true`, `"noUncheckedIndexedAccess": true`, and explicit `"types": ["node"]` (for TS 6.x IDE compatibility) with `.js` relative import extensions under `NodeNext`.
