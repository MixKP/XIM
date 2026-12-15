---
title: Hono & Express Best Practices (Schema-Validated Lightweight HTTP APIs)
category: framework
tags: [framework, hono, express, typescript, http, rest, backend, zod]
summary: "Deep idiomatic Hono and Express 5 guide covering boundary Zod validation middleware, centralized RFC 9457 error handling, and pure createApp(deps) factories for fast in-memory testing."
isCore: false
patterns:
  - patternName: Boundary Schema Validation Middleware (Zero Untyped req.body)
    classification: Hono / Express Idiom
    problemSignals:
      [
        unvalidated express req.body as any,
        reading raw hono json without schema,
        repeating manual if checks in every http route,
      ]
    whenToUse: Validate params, query strings, and JSON bodies at the route edge via Zod middleware (`@hono/zod-validator` or a focused Express Zod middleware) so route handlers receive strictly typed parsed inputs.
    stopRule: Keep validation schemas collocated with route contracts rather than duplicating separate unlinked TypeScript interfaces.
  - patternName: Centralized RFC 9457 Error Handler (No Per-Route Try/Catch)
    classification: Hono / Express Idiom
    problemSignals:
      [
        duplicated try catch res.status 500 in every express route,
        inconsistent json error formats across endpoints,
        leaking internal stack traces,
      ]
    whenToUse: Map typed domain errors to consistent RFC 9457 Problem Details (`type`, `title`, `status`, `detail`) in one central `app.onError` (Hono) or 4-argument error middleware (Express 5).
    stopRule: Never swallow async rejections—use Express 5 native async error forwarding or Hono's async-native handlers without repetitive try/catch wrappers.
  - patternName: Pure createApp(deps) Factory Decoupled from Server Listen
    classification: Hono / Express Idiom
    problemSignals:
      [
        express app.listen at module top level breaking tests,
        global singleton db imported inside route files,
        flaky port binding in api tests,
      ]
    whenToUse: Export a pure `createApp(dependencies)` function that wires routes without binding a TCP port, keeping `serve()` / `app.listen()` solely in the entry file so tests run via in-memory `app.request(...)`.
    stopRule: Avoid mounting business logic directly inside anonymous middleware lambdas; delegate to focused domain use-cases.
---

# Hono & Express Best Practices (Lightweight TypeScript HTTP APIs)

Idiomatic Hono and Express 5 APIs are **schema-validated at the route edge, decoupled from TCP port binding via `createApp(deps)`, and backed by one centralized error boundary**.

## 1. Pure `createApp(deps)` Factory + Validated Routes (Hono Example)

```ts
// Anti-pattern: global DB + unvalidated body + port bound at import time
const app = new Hono();
app.post("/orders", async (c) => {
  try {
    const body = await c.req.json();
    const row = await globalDb.insert(body);
    return c.json(row);
  } catch (err) {
    return c.json({ error: String(err) }, 500);
  }
});
serve({ fetch: app.fetch, port: 3000 });

// Idiomatic Hono: pure factory + Zod edge validation + centralized onError
const createOrderSchema = z.object({
  customerId: z.string().min(1),
  items: z
    .array(z.object({ sku: z.string().min(1), quantity: z.number().int().positive() }))
    .min(1),
});

export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();

  app.onError((error, c) => mapDomainErrorToProblemResponse(error, c));

  app.post("/orders", zValidator("json", createOrderSchema), async (c) => {
    const payload = c.req.valid("json");
    const order = await deps.placeOrder.execute(payload);
    return c.json({ id: order.id, status: order.status }, 201);
  });

  return app;
}
```

## 2. Centralized RFC 9457 Problem Details Error Boundary

Translate domain errors in one place (`app.onError` in Hono, or `(err, req, res, next)` in Express 5) so every endpoint speaks one predictable error contract:

```json
{
  "type": "https://api.example.com/errors/order-not-found",
  "title": "Order Not Found",
  "status": 404,
  "detail": "Order 'ord_123' does not exist."
}
```

Never return raw `error.stack` or raw database driver messages to HTTP clients.

## 3. Clean Middleware & Server Lifecycle

- Keep middleware focused on cross-cutting HTTP concerns (request ID, auth verification, rate limiting, CORS, body size limits)—never embed domain business rules inside middleware.
- In `src/server.ts` (entrypoint only), wire `createApp(deps)`, attach `SIGINT`/`SIGTERM` graceful shutdown handlers, and start listening.
- In tests, invoke `await app.request("/orders", { method: "POST", body: ... })` directly in memory with zero port conflicts.
