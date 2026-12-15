---
title: FastAPI Best Practices (Async Event-Loop Safety, Lifespan & Pydantic v2)
category: framework
tags: [framework, fastapi, python, async, pydantic, rest, backend]
summary: "Deep idiomatic FastAPI guide covering async def vs def event-loop safety, lifespan resource pools, strict Pydantic v2 request/response separation, and Annotated Depends DI."
isCore: false
patterns:
  - patternName: Event-Loop Safe async def vs Sync def Route Discipline
    classification: FastAPI Idiom
    problemSignals:
      [
        blocking requests.get or sync db call inside fastapi async def,
        freezing uvicorn asyncio event loop,
        mixing sync sleep inside async endpoint,
      ]
    whenToUse: Use `async def` endpoints only when awaiting genuinely non-blocking async I/O (`httpx.AsyncClient`, async SQLAlchemy); declare endpoints using synchronous libraries as plain `def` so FastAPI runs them in its worker threadpool.
    stopRule: Never call `time.sleep`, `requests.*`, or synchronous ORM drivers directly inside an `async def` route or dependency.
  - patternName: Lifespan Resource Pools & Annotated Depends Aliases
    classification: FastAPI Idiom
    problemSignals:
      [
        deprecated fastapi on_event startup,
        creating httpx client or db engine per request,
        repeating Depends boilerplate across fastapi endpoints,
      ]
    whenToUse: Manage long-lived pools (DB engine, `httpx.AsyncClient`, Redis) inside an `@asynccontextmanager` `lifespan` handler and expose reusable DI types via `Annotated[Service, Depends(get_service)]`.
    stopRule: Keep dependency callables small and focused; override them cleanly via `app.dependency_overrides` in tests.
  - patternName: Separate Pydantic v2 Request and Response Schemas
    classification: FastAPI Idiom
    problemSignals:
      [
        returning sqlalchemy orm model directly in fastapi,
        leaking password_hash or internal fields,
        reusing one pydantic model for create update and response,
      ]
    whenToUse: Define explicit frozen Pydantic v2 schemas per boundary (`CreateUserRequest` vs `UserResponse` with `ConfigDict(frozen=True, from_attributes=True)`) and declare explicit return types on every route.
    stopRule: Do not put business rules or database queries inside Pydantic `@field_validator` methods—keep validators purely structural.
---

# FastAPI Best Practices (Modern Async Python 3.12+ & Pydantic v2)

Idiomatic FastAPI respects the **asyncio event loop, explicit `lifespan` resource ownership, separated Pydantic v2 boundary contracts, and `Annotated` dependency injection**.

## 1. Never Block the Event Loop (`async def` vs `def`)

This is the single most common FastAPI production bug introduced by AI:

```python
# Anti-pattern: synchronous blocking HTTP inside async def freezes the entire server
@router.get("/rates")
async def get_rates() -> RateResponse:
    response = requests.get("https://rates.example.com/latest", timeout=5)
    return RateResponse(rate=response.json()["usd"])

# Idiomatic FastAPI (async): inject shared httpx.AsyncClient managed by lifespan
@router.get("/rates")
async def get_rates(http_client: HttpClientDep) -> RateResponse:
    response = await http_client.get("https://rates.example.com/latest", timeout=5.0)
    response.raise_for_status()
    return RateResponse.model_validate(response.json())
```

If an endpoint must call a synchronous library (e.g., a sync SDK or CPU-bound library), declare it as plain **`def get_rates(...)`** (without `async`) so FastAPI offloads it to the AnyIO worker threadpool automatically.

## 2. `lifespan` Context Manager (Zero Deprecated `@app.on_event`)

Create shared clients and DB pools once at startup and close them cleanly on shutdown—never instantiate `httpx.AsyncClient()` or a DB engine per request.

```python
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with httpx.AsyncClient(timeout=10.0) as http_client:
        app.state.http_client = http_client
        yield

app = FastAPI(lifespan=lifespan)
```

## 3. Clean `Annotated` Dependencies & Explicit Pydantic v2 Contracts

```python
class CreateOrderRequest(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    sku: str = Field(min_length=1)
    quantity: int = Field(gt=0)

class OrderResponse(BaseModel):
    model_config = ConfigDict(frozen=True, from_attributes=True)
    id: str
    sku: str
    quantity: int

OrderServiceDep = Annotated[OrderService, Depends(get_order_service)]

@router.post("/orders", status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: CreateOrderRequest,
    service: OrderServiceDep,
) -> OrderResponse:
    order = await service.create(sku=payload.sku, quantity=payload.quantity)
    return OrderResponse.model_validate(order)
```

- Set `extra="forbid"` on request models so unexpected client fields fail fast with HTTP 422.
- Register centralized exception handlers (`@app.exception_handler(DomainError)`) so domain layers never import `fastapi.HTTPException`.
