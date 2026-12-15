---
title: Go HTTP Frameworks Best Practices (net/http 1.22+, Gin, Echo & Fiber)
category: framework
tags: [framework, go, golang, net-http, gin, echo, fiber, rest, backend]
summary: "Deep idiomatic Go HTTP guide covering framework-agnostic services (never passing gin.Context or fiber.Ctx to domain), Fiber buffer-reuse safety, handler DI structs, and server timeouts."
isCore: false
patterns:
  - patternName: Framework-Agnostic Services (Never Pass Framework Context Downward)
    classification: Go HTTP Idiom
    problemSignals:
      [
        passing gin.Context or fiber.Ctx or echo.Context into go service or repository,
        coupling business logic to go web framework,
      ]
    whenToUse: Parse HTTP params and JSON inside thin handler methods and pass standard `context.Context` plus plain Go structs into service and repository packages.
    stopRule: Never let `gin`, `echo`, or `fiber` imports appear inside `domain/` or `service/` packages.
  - patternName: Fiber fasthttp Buffer-Reuse Safety & Explicit Context Extraction
    classification: Go HTTP Idiom
    problemSignals:
      [
        fiber c.Params or c.Query string corrupted across concurrent requests,
        passing gin.Context directly to goroutine,
      ]
    whenToUse: "In Fiber (`fasthttp`), copy request strings via `utils.CopyString` (or enable `Immutable: true`) before retaining them beyond the handler or passing to goroutines; in Gin/Echo/net/http pass `c.Request.Context()` cleanly."
    stopRule: Do not use Fiber unless benchmarked throughput justifies giving up `net/http` stdlib compatibility—Go 1.22+ `http.ServeMux` supports method and path-parameter routing natively.
  - patternName: Handler Struct DI, Explicit Server Timeouts & Graceful Shutdown
    classification: Go HTTP Idiom
    problemSignals:
      [
        go http.ListenAndServe without timeouts,
        package-level global db variable in go handlers,
        abrupt server exit dropping in-flight requests,
      ]
    whenToUse: Mount routes on handler structs wired via constructor injection, configure explicit `http.Server` timeouts (`ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`), and handle `SIGTERM`/`SIGINT` with `srv.Shutdown(ctx)`.
    stopRule: Never use bare `http.ListenAndServe(addr, mux)` in production—it runs with zero timeouts and is vulnerable to slowloris connection exhaustion.
---

# Go HTTP Frameworks Best Practices (`net/http` 1.22+, Gin, Echo & Fiber)

Whether using Go 1.22+ standard `net/http`, **Gin**, **Echo**, or **Fiber**, idiomatic Go HTTP services keep **the framework strictly at the transport edge**, wire handlers via structs, and enforce explicit timeouts and graceful shutdown.

## 1. Never Leak `*gin.Context`, `echo.Context`, or `*fiber.Ctx` Into Services

```go
// Anti-pattern: service coupled to Gin HTTP context
func (s *OrderService) Create(c *gin.Context) {
    var req CreateOrderRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(400, gin.H{"error": err.Error()})
        return
    }
    // ...DB logic mixed with HTTP status codes
}

// Idiomatic Go: thin HTTP handler + framework-agnostic service port
type OrderCreator interface {
    Create(ctx context.Context, input CreateOrderInput) (Order, error)
}

type OrderHandler struct {
    orders OrderCreator
}

func NewOrderHandler(orders OrderCreator) *OrderHandler {
    return &OrderHandler{orders: orders}
}

func (h *OrderHandler) HandleCreate(w http.ResponseWriter, r *http.Request) {
    var req createOrderPayload
    if err := decodeStrictJSON(r.Body, &req); err != nil {
        writeProblem(w, http.StatusBadRequest, "invalid_payload", err.Error())
        return
    }

    order, err := h.orders.Create(r.Context(), req.toInput())
    if err != nil {
        writeDomainError(w, err)
        return
    }

    writeJSON(w, http.StatusCreated, toOrderResponse(order))
}
```

## 2. Go 1.22+ `net/http` vs Gin / Echo / Fiber Selection

- **Default to Go 1.22+ `net/http`:** `mux.HandleFunc("POST /v1/orders/{id}", handler.HandleUpdate)` gives method routing, path parameters (`r.PathValue("id")`), and 100% stdlib middleware compatibility with zero third-party lock-in.
- **Gin / Echo:** Always extract `r.Context()` (`c.Request.Context()`) before calling downstream services; never pass `*gin.Context` into background goroutines.
- **Fiber (`fasthttp`) Lifetime Rule:** Values returned by `c.Params()`, `c.Query()`, and `c.Body()` point into **reused buffers** that get overwritten after the handler returns. Always copy via `utils.CopyString(...)` (or set `fiber.Config{Immutable: true}`) before storing or passing them asynchronously.

## 3. Production `http.Server` Timeouts & Graceful Shutdown

- Always configure explicit `http.Server` limits (`ReadHeaderTimeout: 5 * time.Second`, `ReadTimeout: 15 * time.Second`, `WriteTimeout: 30 * time.Second`, `IdleTimeout: 60 * time.Second`) and limit request body sizes with `http.MaxBytesReader`.
- Trap `os.Interrupt` / `syscall.SIGTERM` via `signal.NotifyContext`, call `srv.Shutdown(shutdownCtx)` to drain in-flight requests cleanly, and close DB pools in deferred order.
