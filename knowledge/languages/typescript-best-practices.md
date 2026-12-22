---
title: TypeScript Best Practices (Core Fundamentals, Strict Type-System, Generics, OOP & NodeNext ESM)
category: language
tags:
  [
    language,
    typescript,
    type-system,
    discriminated-union,
    tuples,
    generics,
    utility-types,
    keyof,
    classes,
    zod,
    satisfies,
    nodenext,
    json,
    control-flow,
    map,
    asserts,
    pstack,
  ]
summary: Comprehensive idiomatic TypeScript 5.x/6.x guide covering primitives/unknown/??, narrowing, readonly arrays/tuples/as const over enum, interfaces/functions/classes, branded types/satisfies, generics/utility types/keyof, NodeNext/@types, recursive JsonValue, strict integer/number parsing, for..of/asserts, and Map vs Record.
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
    whenToUse: "Model mutually exclusive states or configuration modes as a union with a literal discriminant (kind, status, or mode) and exhaustively narrow with switch plus never checks."
    stopRule: "Use a single flat interface when all fields are genuinely independent and every combination is valid."
  - patternName: Boundary Schema Narrowing (No as / No ! / No any)
    classification: TypeScript Idiom
    problemSignals:
      [
        unsafe as type assertion,
        non-null bang operator on external data,
        any escape hatch in typescript,
        untrusted json parse cast,
      ]
    whenToUse: "Treat all external input (JSON, HTTP, env, CLI args) as unknown and narrow it once at the boundary via a runtime schema (Zod) or user-defined type predicate (value is T)."
    stopRule: "Reserve `as const` strictly for literal narrowing; never silence compiler errors with `as Type`, `as unknown as Type`, or `@ts-ignore`."
  - patternName: Branded Primitives & satisfies Literals
    classification: TypeScript Idiom
    problemSignals:
      [
        mixing up string ids like userId and orderId,
        widening literal object config types,
        duplicating interface and runtime schema,
      ]
    whenToUse: "Brand semantically distinct primitives to prevent argument swaps, validate config literals with `satisfies` without widening, and derive union types from `as const` tuples or runtime schemas."
    stopRule: "Skip branding for internal single-file locals where confusion between primitives is impossible."
  - patternName: Primitive, Special (unknown/never/void) & Nullish Coalescing (??) Discipline
    classification: TypeScript Idiom
    problemSignals:
      [
        logical OR || clobbering 0 false or empty string in typescript,
        confusing void vs undefined or unknown vs any in typescript,
        unannotated evolving let variable implicitly becoming any,
        numeric precision loss above MAX_SAFE_INTEGER without bigint,
      ]
    whenToUse: 'Use nullish coalescing (`??`) instead of `||` for fallback defaults so valid `0`, `false`, and `""` values are preserved; use `unknown` for untrusted inputs, `never` for impossible branches, and `void` for ignored callback returns; explicitly annotate uninitialized `let` variables (`let found: User | null = null;`); and use `bigint` or decimal strings when values exceed `Number.MAX_SAFE_INTEGER`.'
    stopRule: "Never use boxed uppercase object types (`String`, `Number`, `Boolean`, `Object`, `{}`)—always use lowercase primitives (`string`, `number`, `boolean`, `Record<string, unknown>`)."
  - patternName: Readonly Arrays, Labeled Tuples, noUncheckedIndexedAccess & as const Over enum
    classification: TypeScript Idiom
    problemSignals:
      [
        typescript numeric enum reverse mapping or unsafe number assignment,
        unchecked array or record index access returning T instead of T | undefined,
        mutating array parameter in place via push sort splice,
        anonymous positional tuple obscuring element meaning,
      ]
    whenToUse: "Enable `noUncheckedIndexedAccess: true` so `items[index]` and `record[key]` include `undefined`, accept `readonly T[]` / `ReadonlyMap` / `ReadonlySet` parameters and copy-on-write (`[...items]`, `.toSorted()`), clarify fixed-arity tuples with labels (`readonly [host: string, port: number]`), and replace TypeScript `enum` declarations with `as const` arrays/maps plus `(typeof VALUES)[number]` literal unions."
    stopRule: "Avoid `enum` and especially `const enum`—`enum` emits extra runtime IIFE code with numeric footguns, and `const enum` breaks isolated-module builds and `.d.ts` consumers."
  - patternName: Explicit Module-Boundary Function Types, Interfaces vs Type Aliases & Classes
    classification: TypeScript Idiom
    problemSignals:
      [
        missing explicit return type leaking internal refactored shape across modules,
        hungarian IUserService interface prefix or bloated class hierarchy in typescript,
        missing override keyword silently breaking base class method rename,
        function overload explosion replaceable by union parameter,
      ]
    whenToUse: "Annotate explicit parameter and return types on all exported functions and public methods (`explicit-module-boundary-types`), use `interface` (without Hungarian `I` prefixes) for extendable object/port contracts and `type` for unions/tuples/intersections, prefer union parameters over multi-signature overloads when return types stay identical, and use `private readonly` fields plus `override` (`noImplicitOverride: true`) on stateful/adapter classes."
    stopRule: "Do not wrap stateless pure functions inside exported utility classes when module functions or a private stateless service singleton are cleaner."
  - patternName: Constrained Generics, Built-In Utility Types, keyof & Template Literal Types
    classification: TypeScript Idiom
    problemSignals:
      [
        single-use unconstrained generic type parameter adding zero type safety,
        hand-duplicating partial or picked interface fields in typescript,
        Object.keys cast to keyof T unsafely on open structural types,
        untyped string concatenation for event or route keys,
      ]
    whenToUse: "Introduce a generic `<T extends Constraint>` only when it links multiple positions (input-to-output or sibling arguments); derive DTO/update shapes from one canonical type via `Readonly<T>`, `Pick<T, K>`, `Omit<T, K>`, `Partial<T>`, `Record<K, V>`, `ReturnType<typeof fn>`, and `Awaited<T>`; iterate entries via `Object.entries` rather than casting `Object.keys` to `(keyof T)[]`; and model structured string keys with template literal types."
    stopRule: "Never declare a generic `<T>` that appears only in the return type (`function parse<T>(raw: string): T`)—that is a disguised unsafe cast."
  - patternName: Strict tsconfig, import type, NodeNext ESM & DefinitelyTyped (@types) Hygiene
    classification: TypeScript Idiom
    problemSignals:
      [
        missing .js extension on relative ESM imports under NodeNext,
        runtime circular import caused by value-importing typescript types,
        catch error assumed to be Error without narrowing unknown,
        hand-rolled any ambient module shims hiding missing @types packages,
      ]
    whenToUse: 'Enable `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, and `moduleResolution: "NodeNext"` with explicit `.js` relative import extensions; mark type-only imports with `import type` (`verbatimModuleSyntax`) to prevent runtime circular imports; narrow `catch (error: unknown)` with `error instanceof Error`; and install official `@types/*` packages (DefinitelyTyped) with explicit `"types": ["node"]`.'
    stopRule: 'Never silence missing third-party types with `declare module "*"` `any` shims or `@ts-ignore`—isolate untyped external boundaries behind a small validated adapter.'
  - patternName: Recursive JsonValue Types & Safe JSON Serialization Boundaries
    classification: TypeScript Idiom
    problemSignals:
      [
        typing json payload or metadata column with any or Record string any in typescript,
        JSON.stringify throwing on BigInt circular reference or silently dropping undefined,
        recursive JsonValue JsonObject JsonArray type definition in typescript,
      ]
    whenToUse: "Model arbitrary JSON-serializable payloads with a recursive `JsonValue` union (`string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue }`) instead of `any` or `object`, parse inbound JSON strings as `unknown` before schema/predicate narrowing, and convert `bigint`, `Date`, `Map`, or `Set` values explicitly before `JSON.stringify`."
    stopRule: "Use a concrete domain `interface` or Zod schema whenever the payload shape is known—reserve `JsonValue` strictly for genuinely open JSON columns, telemetry attributes, or RPC envelopes."
  - patternName: Integer Validation & Strict String-to-Number Conversion
    classification: TypeScript Idiom
    problemSignals:
      [
        Number empty string returning 0 or parseInt accepting trailing garbage characters,
        typescript integer type validation Number.isSafeInteger float precision,
        global isNaN coercing strings instead of Number.isNaN Number.isFinite,
      ]
    whenToUse: 'Remember TypeScript `number` is IEEE-754 float64 with no separate `int` runtime primitive: validate integer invariants with `Number.isSafeInteger(n)`, parse numeric strings strictly by trimming non-empty input + `Number(trimmed)` + `Number.isFinite(n)` (or `/^-?\d+$/` before `Number.parseInt(raw, 10)`), and always use `Number.isNaN` instead of global coercing `isNaN`.'
    stopRule: 'Never pass unvalidated user strings directly to `Number(raw)` (where `""` and `"   "` silently become `0`) or `parseInt(raw)` (which ignores trailing non-digits like `"42px"` and requires an explicit radix `10`).'
  - patternName: Control-Flow Loops (for...of Over .forEach) & Assertion Functions (asserts)
    classification: TypeScript Idiom
    problemSignals:
      [
        Array forEach async callback dropping promises or losing typescript type narrowing,
        typescript control flow narrowing reset inside closure callback,
        custom assertion function asserts condition or asserts value is non nullable,
      ]
    whenToUse: "Prefer `for (const item of items)` over `.forEach(...)` whenever the loop `await`s promises, uses `break`/`continue`/`return`, or relies on TypeScript control-flow narrowing of outer variables; for concurrent async mapping use `await Promise.all(items.map(...))`; and annotate invariant-throwing helpers with `asserts condition` or `asserts value is NonNullable<T>` so the compiler narrows all subsequent lines."
    stopRule: "Never pass an `async` callback to `.forEach(async () => ...)`—`.forEach` ignores returned Promises, causing unhandled rejections and race conditions."
  - patternName: Key-Value Pair Selection (Map<K, V> vs Record<K, V>) & Exact Optional Properties
    classification: TypeScript Idiom
    problemSignals:
      [
        choosing Map vs Record or index signature for dynamic key value pairs in typescript,
        dynamic user key colliding with Object prototype __proto__ constructor,
        exactOptionalPropertyTypes optional property vs explicit undefined value,
      ]
    whenToUse: "Use `Map<K, V>` (or `ReadonlyMap<K, V>`) for dynamic runtime key-value collections with untrusted user keys, frequent insertions/deletions, non-string keys, or `.size` checks; reserve `Record<KnownUnion, V>` (paired with `satisfies`) for finite compile-time key unions and `{ readonly [key: string]: V | undefined }` for pure JSON dictionaries; and omit undefined optional keys via conditional spread (`...(tag !== undefined ? { tag } : {})`) for `exactOptionalPropertyTypes` compatibility."
    stopRule: "Never index a plain `{}` / `Record<string, V>` directly with unvalidated external keys without `Object.hasOwn(record, key)` or a `Map`, as `'__proto__'` and `'constructor'` collide with `Object.prototype`."
---

# TypeScript Best Practices (Core Fundamentals, Strict Type-System, Generics, OOP & NodeNext ESM)

Grounded in the complete TypeScript curriculum (primitives, special types, arrays, tuples, objects, enums vs `as const`, aliases & interfaces, unions, functions, narrowing vs casting, classes, generics, utility types, `keyof`, strict `null`/`undefined`, and DefinitelyTyped `@types/*`), `pstack/skills/typescript-best-practices`, and _Effective TypeScript_. Core rule: **A wrong program should not compile.** Every `any`, `as Type`, `!`, or `@ts-ignore` turns a compile-time guarantee into a silent runtime crash.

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

## 2. Primitives, Special Types (`unknown`, `never`, `void`) & Nullish Safety (`??` vs `||`)

- **Lowercase Primitives Only:** Always use `string`, `number`, `boolean`, `bigint`, and `symbol`—never boxed wrapper types (`String`, `Number`, `Boolean`, `Object`, `{}`). Use `bigint` or integer minor units/decimal strings whenever precision exceeds `Number.MAX_SAFE_INTEGER`.
- **Special Types Discipline:**
  - `unknown`: Safe top type for untrusted inputs (`JSON.parse`, `catch (error: unknown)`, external payloads) that forces narrowing before use.
  - `never`: Bottom type for unreachable branches (`assertNever`), exhaustive switches, and functions that always throw.
  - `void`: Return type indicating callers must not rely on a return value.
  - `any`: Banned—disables the type checker and spreads silently through inference. Also explicitly annotate uninitialized `let` variables (`let matched: Order | null = null;`) so they never evolve implicitly as `any`.
- **`??` Over `||` & Optional Chaining (`?.`):** Use nullish coalescing (`count ?? 10`) instead of logical OR (`count || 10`), which silently overwrites valid `0`, `false`, and `""` values. Never silence `undefined`/`null` with the non-null bang operator (`value!`).

## 3. Zero Unsafe Casting (`any`, `as Type`, `!`) — The Narrowing Hierarchy

TypeScript casting (`as Type` or `<Type>`) does **not** convert or validate data at runtime—it merely tells the compiler to trust you blindly. Always narrow `unknown` in this order:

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

## 4. `readonly` Arrays, Labeled Tuples, `noUncheckedIndexedAccess` & `as const` Over `enum`

- **Immutable Parameters by Default:** Accept `readonly T[]`, `ReadonlyMap<K, V>`, and `ReadonlySet<T>` in function signatures and return new arrays (`[...items]`, `.toSorted(...)`) rather than mutating caller inputs in place.
- **`noUncheckedIndexedAccess: true`:** Indexing `items[index]` or `record[key]` must yield `T | undefined` so out-of-bounds reads and missing keys are handled explicitly instead of crashing at runtime.
- **Labeled Tuples:** Use labeled readonly tuples (`type Endpoint = readonly [host: string, port: number]`) when fixed position order carries meaning; switch to a named `interface` beyond 2–3 fields.
- **Prefer `as const` Literal Unions Over `enum`:** TypeScript numeric `enum`s emit extra runtime IIFE objects with reverse mappings and historically allowed arbitrary numeric assignment, while `const enum` breaks isolated transpilation. Derive both runtime values and union types from one `as const` source of truth:

```ts
export const ROLES = ["admin", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const ROLE_PERMISSIONS = {
  admin: ["read", "write", "delete"],
  editor: ["read", "write"],
  viewer: ["read"],
} satisfies Record<Role, readonly string[]>;
```

## 5. Type Aliases vs Interfaces, Explicit Function Boundaries & Clean OOP Classes

- **`interface` vs `type`:** Use `interface` (clean `PascalCase`, **zero** Hungarian `I`-prefixes like `IUserService`) for object shapes and port contracts; use `type` for unions, discriminated unions, tuples, intersections, and mapped/conditional types.
- **Explicit Module-Boundary Function Signatures:** Declare explicit parameter and return types on every exported function and public class method (`@typescript-eslint/explicit-module-boundary-types`) so accidental internal refactors never silently break downstream callers. Prefer union parameters over redundant function overloads when return types do not vary by input.
- **Clean OOP Classes:** Mark fields `private readonly` (or `protected`), enable `"noImplicitOverride": true` so overridden methods require `override`, and use classes when encapsulating real boundary state, lifecycle invariants, or Strategy/Adapter polymorphism—not ceremonial wrappers around pure stateless functions.

## 6. Branded Primitives, `satisfies` Literals & Constructive Non-Empty Types

Prevent swapping structurally identical primitives (`UserId` vs `OrderId`), validate literal config maps with `satisfies` without widening literal values, and model non-empty lists structurally rather than relying on runtime `!` assertions.

```ts
type Brand<T, Label extends string> = T & { readonly __brand: Label };
type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;
type NonEmptyList<T> = readonly [T, ...T[]];
```

## 7. Constrained Generics, Utility Types, `keyof` / `typeof` & Template Literal Types

- **The Golden Rule of Generics:** A generic type parameter `<T>` must relate **at least two** positions (e.g., parameter-to-return or two sibling parameters) and carry the narrowest constraint (`<T extends { readonly id: string }>`). Never write single-use return-only generics like `function parse<T>(raw: string): T`—that is a hidden `as` cast.
- **Built-In Utility Types:** Derive view/update contracts from one canonical interface rather than copy-pasting fields: `Readonly<T>`, `Partial<T>`, `Required<T>`, `Pick<T, K>`, `Omit<T, K>`, `Record<K, V>`, `NonNullable<T>`, `Exclude<U, M>`, `Extract<U, M>`, `ReturnType<typeof fn>`, `Parameters<typeof fn>`, and `Awaited<T>`.
- **`keyof`, `typeof` & Template Literals:** Use `keyof typeof MAP` on `as const` lookup tables; iterate runtime objects via `Object.entries(obj)` instead of casting `Object.keys(obj)` to `(keyof T)[]` (TypeScript object types are structurally open and may contain extra keys at runtime). Model structured identifiers with template literal types: ``type EventChannel = `${"order" | "billing"}.${"created" | "failed"}` ``.

## 8. Strict `tsconfig`, `import type`, `NodeNext` ESM & DefinitelyTyped (`@types/*`)

- **Baseline `tsconfig.json` Strictness:** Always enable `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, `"forceConsistentCasingInFileNames": true`, and explicit `"types": ["node"]` (ensures TypeScript 5.x/6.x IDE & CI parity).
- **`NodeNext` ESM & `import type`:** Under `"module": "NodeNext"` and `"moduleResolution": "NodeNext"`, write explicit `.js` extensions on relative imports (`import { orderService } from "./order-service.js";`) and mark type-only imports with `import type { Order }` to eliminate runtime circular imports.
- **DefinitelyTyped (`@types/*`) & `catch (error: unknown)`:** Install official `@types/<pkg>` packages for untyped JS libraries rather than writing `declare module "*"` `any` shims. Always type catch clauses as `catch (error: unknown)` and narrow via `error instanceof Error`.

## 9. Recursive `JsonValue` Types & Safe JSON Serialization

Never fall back to `any` or `Record<string, any>` when typing open JSON columns, webhook metadata, or RPC envelopes. Model JSON-serializable data recursively and serialize non-JSON runtime types explicitly:

```ts
export type JsonPrimitive = string | number | boolean | null;
export type JsonArray = readonly JsonValue[];
export type JsonObject = { readonly [key: string]: JsonValue };
export type JsonValue = JsonPrimitive | JsonArray | JsonObject;
```

- **Serialization Edge Cases:** `JSON.stringify` throws `TypeError` on `bigint` and circular references, omits object properties whose values are `undefined`/`symbol`/functions (converting them to `null` inside arrays), and collapses `Map`/`Set` into `{}` unless converted first via `Object.fromEntries(...)` / `Array.from(...)`.
- **Prefer Concrete Schemas First:** Reserve `JsonValue` strictly for genuinely schemaless JSON payloads; whenever the structure is known, validate inbound `JSON.parse` output with a concrete Zod schema or type guard.

## 10. Integer Invariants & Strict String/Number Conversion

TypeScript's `number` is IEEE-754 float64 with no distinct runtime `int` type:

- **Validate Integers Explicitly:** Guard IDs, counts, and array indices with `Number.isSafeInteger(n)`, represent money in integer minor units or decimal strings, and use `bigint` beyond `Number.MAX_SAFE_INTEGER`.
- **Avoid Coercion Traps:** `Number("")` and `Number("   ")` silently return `0`, `Number.parseInt("42px", 10)` silently returns `42`, and global `isNaN(" ")` coerces `" "` to `0` (`false`). Always trim, check non-empty input, verify `Number.isFinite` / `Number.isSafeInteger`, and use `Number.isNaN`:

```ts
export const parseStrictInt = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
};
```

- **Number-to-String Formatting:** Prefer `String(value)` (or template literals) for canonical strings, `value.toFixed(digits)` for fixed decimals, and `Intl.NumberFormat` for user-facing locale formatting.

## 11. Control-Flow Loops (`for...of` vs `.forEach`) & Assertion Functions (`asserts`)

- **Prefer `for...of` Over `.forEach`:** `.forEach(...)` runs inside a nested callback closure, which resets TypeScript's control-flow narrowing on outer `let` variables, ignores `break`/`continue`/`return`, and **silently drops Promises** when passed an `async` callback. Use `for (const item of items)` for sequential `await` or early exits, and `await Promise.all(items.map(async (item) => ...))` for concurrent async work.
- **TypeScript Assertion Functions (`asserts`):** When a helper validates an invariant and throws on failure, annotate its return type with `asserts` (requires an explicit type annotation) so TypeScript narrows all subsequent lines without non-null `!`:

```ts
export const assertDefined: <T>(value: T, message: string) => asserts value is NonNullable<T> = (
  value,
  message,
) => {
  if (value === null || value === undefined) {
    throw new Error(message);
  }
};
```

## 12. Key-Value Pairs (`Map` vs `Record`) & Optional Property Semantics

- **Choose the Right Key-Value Container:**
  - `Record<KnownUnion, V>` (with `satisfies`): Best for finite, compile-time known literal key sets (e.g., `Record<Role, readonly string[]>`).
  - `Map<K, V>` / `ReadonlyMap<K, V>`: Best for dynamic runtime keys, untrusted user keys (immune to `__proto__` / `constructor` prototype collisions), non-string keys, frequent add/delete mutations, and `O(1)` `.size`.
  - Plain dictionary `{ readonly [key: string]: V | undefined }`: Use `Object.hasOwn(dict, key)` before trusting property lookup.
- **Exact Optional Properties & Shallow Spread:** Under `exactOptionalPropertyTypes: true`, `{ tag?: string }` means the key may be omitted—not explicitly set to `undefined`. Omit absent fields via conditional spread (`...(tag !== undefined ? { tag } : {})`), and remember `{ ...obj }` / `[...arr]` perform **shallow** copies only (use `structuredClone` when deep isolation is required).
