---
title: React 19 & Next.js App Router Best Practices
category: framework
tags: [framework, react, nextjs, rsc, hooks, typescript, frontend]
summary: "Deep idiomatic React 19+ and Next.js App Router guide covering Server Components by default, leaf use client boundaries, deriving state without useEffect, and validated Server Actions."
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
    whenToUse: Keep Next.js App Router pages and layouts as React Server Components fetching data directly on the server, pushing `"use client"` down to the smallest interactive leaf components.
    stopRule: Never pass non-serializable functions or class instances across the Server-to-Client boundary; pass plain data or render Server Components as `children` slots inside Client wrappers.
  - patternName: Derive State During Render (No useEffect State Sync)
    classification: React / Next.js Idiom
    problemSignals:
      [
        react useEffect calling setState for derived value,
        syncing props to state in useEffect,
        triggering form submit inside useEffect,
      ]
    whenToUse: Compute derived values inline during render and execute user-triggered side effects directly inside event handlers—reserving `useEffect` exclusively for synchronizing with external non-React systems with cleanup.
    stopRule: Only add `useMemo` or `useCallback` when profiling proves an expensive computation or referential identity is required by a memoized child/effect dependency.
  - patternName: Validated Server Actions & Discriminated Result Unions
    classification: React / Next.js Idiom
    problemSignals:
      [
        unvalidated nextjs server action input,
        missing auth check inside server action,
        throwing raw error to client ui,
      ]
    whenToUse: Treat every Next.js Server Action and Route Handler as a public HTTP endpoint—authenticate the session, parse inputs via Zod, and return a typed discriminated result union (`ok` vs `error`).
    stopRule: Never rely on client-side form validation or hidden UI buttons as security boundaries.
---

# React 19 & Next.js App Router Best Practices

Idiomatic modern React & Next.js keeps **data fetching on the server, `"use client"` at interactive leaves, derived state out of `useEffect`, and Server Actions strictly validated at the boundary**.

## 1. Derive State During Render — Stop Abusing `useEffect`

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

Use `useEffect` **only** to synchronize with an external system (DOM observers, WebSockets, third-party imperative SDKs) and always return a cleanup function. Reset component state on ID change using React `key={userId}` rather than an effect calling `setState`.

## 2. Server Components First, `"use client"` at Interactive Leaves

- Keep layouts, pages, and data-loading containers as **Server Components**—fetch data directly on the server without exposing secrets or shipping heavy libraries to the browser.
- Extract only interactive controls (buttons, forms, tabs) into small `"use client"` leaf files.
- Compose Server Components inside Client layout wrappers via the `children: ReactNode` slot prop so server subtrees stay zero-JS on the client.

## 3. Validate Every Server Action & Route Handler Like a Public API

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

## 4. Clean Component Contracts & State Placement

- Model mutually exclusive props as **Discriminated Unions** rather than 8 optional boolean flags (`isPrimary?`, `isDanger?`, `isLoading?`).
- Store shareable filters, pagination, and active tabs in **URL search params**, server entities in **RSC / query cache**, and keep global client stores tiny.
