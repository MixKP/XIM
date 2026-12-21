---
title: Python Best Practices (Core Fundamentals, Collections, OOP, Typing, I/O & Modern Python 3.12+)
category: language
tags:
  [
    language,
    python,
    pep8,
    typing,
    protocol,
    dataclasses,
    collections,
    generators,
    enum,
    datetime,
    regex,
    json,
    pathlib,
    pydantic,
    venv,
  ]
summary: Comprehensive idiomatic Python 3.12+ & PEP 8/20 guide covering types/truthiness/Decimal, match/case & safe functions, collections/generators, dataclasses/StrEnum/Protocol, context managers, pathlib/UTC datetime/JSON/RegEx, and uv/venv.
isCore: false
patterns:
  - patternName: Frozen Dataclasses & Pydantic Boundary Parsing
    classification: Python Idiom
    problemSignals:
      [
        untyped python dict any bag passed across functions,
        java style getter setter class in python,
        mutating shared config dict in python,
      ]
    whenToUse: "Parse untrusted external payloads (JSON, HTTP, env) once at the edge with Pydantic or explicit parsers, and pass immutable `@dataclass(frozen=True, slots=True)` domain objects internally."
    stopRule: "Avoid wrapping simple 1-field primitives in heavy BaseModel classes inside tight inner loops."
  - patternName: Structural Subtyping with typing.Protocol
    classification: Python Idiom
    problemSignals:
      [
        deep abc abstract base class hierarchy in python,
        coupling adapters to base class inheritance,
        duck typing without static type checking,
      ]
    whenToUse: "Define small structural interfaces using `typing.Protocol` so adapters satisfy contracts by implementing matching methods without inheriting from a base class."
    stopRule: "Use `abc.ABC` only when concrete template behavior or runtime `isinstance` registration is genuinely required."
  - patternName: Context Managers & Narrow Exception Chaining
    classification: Python Idiom
    problemSignals:
      [
        bare except pass in python,
        manual file open and close without with,
        swallowing original exception traceback,
      ]
    whenToUse: "Manage files, locks, DB sessions, and HTTP clients via `with` / `async with`, catch only narrow expected exceptions, and preserve causality using `raise DomainError(...) from err`."
    stopRule: "Keep `try` blocks tightly scoped around the single fallible statement—never wrap 30 lines of logic in one broad `try/except`."
  - patternName: Types, Truthiness (is None), Decimal Money & f-String Safety
    classification: Python Idiom
    problemSignals:
      [
        python is vs == value comparison bug,
        truthiness if not value bug treating zero 0 or empty string as missing None,
        float precision bug in python currency calculation,
        string concatenation with + in python loop,
      ]
    whenToUse: 'Test `None` singletons exclusively with `is None` / `is not None` (never `== None`, and never `is` on `int`/`str` values), guard optional numbers/strings with `if value is None:` rather than `if not value:` (which misclassifies `0` and `""` as missing), use `decimal.Decimal("19.99")` (from `str`) for money, join loop strings with `"".join(parts)`, and format display text with f-strings.'
    stopRule: "Never interpolate f-strings into SQL queries or shell commands—use parameterized query bindings and `subprocess.run([...], shell=False)` argument lists."
  - patternName: Control Flow, Structural Pattern Matching (match/case) & Safe Function Signatures
    classification: Python Idiom
    problemSignals:
      [
        mutable default list or dict argument in python def,
        late binding closure loop variable bug in python lambda,
        sprawling isinstance elif chains in python,
        positional boolean flag trap in python function signature,
      ]
    whenToUse: "Use `None` sentinels for mutable defaults (`tags: list[str] | None = None`), force boolean/config options to be keyword-only after `*` (`def save(data: bytes, *, overwrite: bool = False)`), capture loop variables explicitly in closures (`step=step`), avoid mutating `global` state, and use `match`/`case` (paired with `typing.assert_never`) for algebraic or structural branching."
    stopRule: "Keep simple 2-way checks as plain `if/else` rather than `match/case`, and never assign `fn = lambda ...` to a variable—define a named `def` function instead (PEP 8)."
  - patternName: Collections (list, tuple, set, dict, deque), Comprehensions & Lazy Generators
    classification: Python Idiom
    problemSignals:
      [
        membership check in python list instead of set,
        modifying python list or dict while iterating RuntimeError,
        materializing huge list in memory instead of generator yield,
        nested unreadable 3-level list comprehension in python,
      ]
    whenToUse: "Select `list` for ordered mutable sequences, `tuple` for fixed immutable records, `set`/`frozenset` for O(1) membership and set algebra, `dict` (insertion-ordered) with `.get()`/`defaultdict`/`Counter`, and `collections.deque` for O(1) FIFO queues (never `list.pop(0)`); build a new collection or iterate over `list(d.items())` instead of mutating during iteration; stream large datasets lazily with `yield` generators; and cap comprehensions at 1–2 simple clauses."
    stopRule: "Replace nested multi-clause comprehensions or `map(lambda ...)` chains with a named `for` loop or generator function whenever readability drops."
  - patternName: Classes, Frozen Dataclasses, StrEnum & Composition Over Deep Inheritance
    classification: Python Idiom
    problemSignals:
      [
        class attribute mutable list shared across all python instances,
        stringly typed status constants instead of enum.StrEnum,
        diamond multiple inheritance MRO fragility in python,
        manual __init__ __repr__ __eq__ boilerplate on data class,
      ]
    whenToUse: "Declare per-instance mutable fields inside `__init__` or via `field(default_factory=list)` on `@dataclass` (never as mutable class-body lists/dicts shared by every instance), model closed string/integer states with `enum.StrEnum` / `enum.Enum`, expose computed attributes via `@property` rather than Java-style `get_x()`/`set_x()`, and favor composition + `Protocol` polymorphism over multiple or deep class inheritance."
    stopRule: "Do not hand-write `__init__`, `__eq__`, and `__hash__` on value objects when `@dataclass(frozen=True, slots=True)` generates consistent equality and hashing automatically."
  - patternName: Pathlib UTF-8 File I/O, Timezone-Aware UTC Datetimes, Safe JSON/RegEx & VirtualEnvs
    classification: Python Idiom
    problemSignals:
      [
        naive python datetime.now or utcnow timezone bug,
        python open without explicit encoding utf-8 or with context manager,
        os.path string concatenation or path traversal in python,
        global pip install polluting system python without venv or uv,
      ]
    whenToUse: 'Use `pathlib.Path` with explicit `encoding="utf-8"` and `.resolve().is_relative_to(base_dir)` path-traversal guards; generate timestamps with `datetime.now(timezone.utc)` and `zoneinfo.ZoneInfo` (never deprecated naive `datetime.utcnow()` or bare `datetime.now()`); precompile module-level `re.compile(...)` patterns; guard scripts with `if __name__ == "__main__":` (zero import-time I/O); and isolate dependencies per project with `uv` or `python -m venv` plus locked `pyproject.toml`.'
    stopRule: "Never deserialize untrusted external bytes with `pickle` or `yaml.load`—use `json.loads` paired with Pydantic or explicit schema validation."
---

# Python Best Practices (Core Fundamentals, Collections, OOP, Typing, I/O & Python 3.12+)

Grounded in the complete Python curriculum (variables, types, strings, control flow, `match`/`case`, functions, collections, iterators/generators, OOP, typing, exceptions, file I/O, `datetime`, JSON, RegEx, modules, and virtual environments), **PEP 8**, **PEP 20 (_The Zen of Python_)**, and modern typed Python 3.12+. Idiomatic Python is **explicit, flat, statically typed at boundaries, and free of Java-style boilerplate**.

## 1. Types, Truthiness (`is None`), Numbers (`Decimal`), Strings & Scope

- **Identity (`is`) vs Equality (`==`):** Use `is None` / `is not None` for singleton identity checks; always use `==` for value comparisons on `int`, `float`, and `str` (CPython caches small integers `-5..256` and interns short strings, so `is` appears to work in toy tests and fails unpredictably on real data).
- **Explicit `None` Checks Over Truthiness:** Never write `if not limit:` when `0`, `0.0`, or `""` are valid values—write `if limit is None:`. Reserve bare truthiness (`if items:`) for non-empty collection checks.
- **Exact Money & Numbers:** Never use binary `float` for currency (`0.1 + 0.2 != 0.3`). Construct `Decimal("19.99")` from `str` (never `Decimal(0.1)`), or store integer minor units (`amount_cents: int`).
- **Strings & Injection Safety:** Use f-strings (`f"order {order_id}"`) for display formatting and `"".join(chunks)` for loop assembly. **Never** build SQL queries or shell commands with f-strings—use parameterized queries and `subprocess.run([...], shell=False)`.
- **Lexical Scope (LEGB) & Zero `global` Mutation:** Pass state as function arguments and return values rather than mutating module-level state with `global`.

## 2. Control Flow, Structural Pattern Matching (`match`/`case`) & Safe Function Signatures

- **No Mutable Default Arguments:** Default values in `def` are evaluated **once at import time**. Never write `def add_tag(tags: list[str] = []):`; always use `tags: Sequence[str] | None = None`.
- **Keyword-Only Flags (`*`):** Force optional booleans and configuration flags to be keyword-only so call sites stay self-documenting: `def write_report(data: bytes, *, overwrite: bool = False) -> None:`.
- **Avoid Late-Binding Closure Bugs & Named Lambdas:** Lambdas inside loops capture the loop variable by reference (`[lambda x: x + i for i in range(3)]` returns `+2` for all three!). Bind explicitly (`lambda x, i=i: x + i`) or define a helper `def`. Per PEP 8, never assign `fn = lambda ...` to a variable—write `def fn(...):`.
- **Structural Pattern Matching (`match`/`case`):** Use Python 3.10+ `match`/`case` with dataclasses or unions (paired with `typing.assert_never`) to replace sprawling `isinstance` `if/elif` ladders while keeping simple 2-way checks as plain `if/else`.

```python
from typing import assert_never

def summarize(result: PaymentApproved | PaymentDeclined) -> str:
    match result:
        case PaymentApproved(tx_id=tx_id):
            return f"approved:{tx_id}"
        case PaymentDeclined(reason=reason):
            return f"declined:{reason}"
        case _ as unreachable:
            assert_never(unreachable)
```

## 3. Collections (`list`, `tuple`, `set`, `dict`, `deque`), Iterators & Lazy Generators

- **Pick the Right Built-In Structure:**
  - `list`: Ordered, mutable sequence; never call `list.pop(0)` in a loop (O(n) shift)—use `collections.deque` (`popleft()` is O(1)).
  - `tuple`: Immutable ordered record; hashable when elements are hashable (safe as `dict` keys or `set` members).
  - `set` / `frozenset`: O(1) membership (`if user_id in allowed_ids:`) and set algebra (`|`, `&`, `-`).
  - `dict`: Insertion-ordered key-value map (Python 3.7+); use `.get(key, default)`, `collections.defaultdict`, or `collections.Counter` instead of manual `if key not in d:` boilerplate.
- **Safe Iteration & `enumerate`/`zip`:** Iterate directly (`for item in items:`), use `enumerate(items, start=1)` for indices, and `zip(left, right, strict=True)` to catch length mismatches. Never add/delete keys on a `dict` or mutate a `list` while iterating over it—build a new collection or iterate over `list(mapping.items())`.
- **Comprehensions vs Lazy Generators:** Keep list/dict/set comprehensions to **1–2 simple clauses**. For large files or streams, use generator functions (`yield`) or generator expressions (`sum(row.amount for row in rows)`) so memory stays O(1) instead of materializing huge intermediate lists.

## 4. Classes, Dataclasses, `@property`, `StrEnum` & Composition Over Inheritance

- **Pythonic Data Modeling:** Never pass untyped `dict[str, Any]` bags across domain logic, and never write Java-style `get_email()` / `set_email()` methods. Parse untrusted payloads once at the edge (Pydantic or explicit parser) and pass `@dataclass(frozen=True, slots=True)` objects internally.
- **Never Share Mutable Class Attributes:** Putting `items: list[str] = []` on a plain class body shares one list across **every instance**! Always initialize mutable fields inside `__init__` or via `field(default_factory=list)` on a `@dataclass`.
- **Rich `StrEnum` / `Enum` & `@property`:** Replace stringly typed status constants with `enum.StrEnum` (Python 3.11+) and expose computed attributes via `@property`. Prefer composition over deep multiple-inheritance hierarchies.

```python
from dataclasses import dataclass, field
from decimal import Decimal
from enum import StrEnum

class OrderStatus(StrEnum):
    PENDING = "pending"
    PAID = "paid"

@dataclass(frozen=True, slots=True)
class InvoiceLine:
    sku: str
    unit_price: Decimal
    quantity: int
    tags: tuple[str, ...] = field(default_factory=tuple)

    def __post_init__(self) -> None:
        if self.quantity <= 0:
            raise ValueError("quantity must be positive")

    @property
    def subtotal(self) -> Decimal:
        return self.unit_price * self.quantity
```

## 5. Modern Type Hints (Python 3.12+) & `typing.Protocol` Polymorphism

- Use PEP 604 unions (`User | None`) instead of legacy `Optional[User]`, built-in generics (`list[str]`, `dict[str, int]`), and Python 3.12 `type Alias = ...` / `def first[T](items: Sequence[T]) -> T:` syntax.
- Accept read-only abstract collections (`collections.abc.Sequence[T]`, `Mapping[K, V]`, `Iterable[T]`) in function parameters rather than concrete `list[T]`/`dict[K, V]` when you only read or iterate.
- Define ports with `typing.Protocol` (structural duck-typing verified by `mypy`/`pyright`) instead of forcing adapters to inherit from `abc.ABC`.

```python
from collections.abc import Sequence
from typing import Protocol

class KnowledgeStore(Protocol):
    def find_by_slug(self, slug: str) -> str | None: ...

def summarize_slugs(store: KnowledgeStore, slugs: Sequence[str]) -> list[str]:
    return [content for slug in slugs if (content := store.find_by_slug(slug)) is not None]
```

## 6. Exceptions (`try` / `except` / `else` / `finally`) & Context Managers (`with` / `async with`)

- **Tightly Scoped `try` & Narrow `except`:** Wrap only the exact fallible statement in `try:`, catch specific exceptions (`FileNotFoundError`, `ValueError`, `KeyError`), put post-success logic in `else:`, and guarantee cleanup in `finally:` or a context manager.
- **Ban Bare `except:` & Silent Swallowing:** Never write bare `except:` (it catches `KeyboardInterrupt` and `SystemExit`) or `except Exception: pass`. Always preserve causality with `raise ConfigLoadError(f"invalid config: {path}") from err`.
- **Context Managers Everywhere:** Manage files, locks, DB transactions, and HTTP clients via `with` / `async with` (or `@contextlib.contextmanager`).

## 7. File Handling (`pathlib.Path`), Timezone-Aware `datetime`, Safe JSON & Precompiled RegEx

- **`pathlib.Path` + Explicit UTF-8 + Containment Guard:** Use `pathlib.Path` instead of `os.path.join` or raw `open(...)` without encoding. Always pass `encoding="utf-8"`, use `with path.open(...)` for streaming reads/writes, and verify user-supplied paths stay inside the intended directory:

```python
from pathlib import Path

def read_export_text(base_dir: Path, relative_name: str) -> str:
    resolved_base = base_dir.resolve()
    target = (resolved_base / relative_name).resolve()
    if not target.is_relative_to(resolved_base):
        raise ValueError(f"Path escapes base directory: {relative_name}")
    return target.read_text(encoding="utf-8")
```

- **Timezone-Aware UTC `datetime`:** Always create timestamps with `datetime.now(timezone.utc)` and convert for display via `zoneinfo.ZoneInfo("Asia/Bangkok")`. **Never** use deprecated naive `datetime.utcnow()` or bare `datetime.now()`, which break across DST and server timezones.
- **Safe JSON & Precompiled `re.Pattern`:** Parse external payloads via `json.loads` / `json.dumps` (never `pickle.loads` or unsafe `yaml.load` on untrusted data). Hoist `SKU_PATTERN = re.compile(r"^[A-Z]{3}-\d{4}$")` at module scope instead of recompiling regex strings inside loops, and guard against catastrophic backtracking (ReDoS).

## 8. Modules, `__main__` Entrypoints, Virtual Environments (`uv` / `venv`) & Concurrency

- **Zero Import-Time Side Effects:** Never open DB connections, read files, or run CLI logic at module top-level—guard executable scripts with `if __name__ == "__main__":` and avoid `from module import *`.
- **Isolated Virtual Environments:** Never install project packages into system Python with bare `pip install`. Always isolate dependencies per project using `uv` (`uv init`, `uv sync`, `uv.lock`) or `python -m venv .venv` pinned in `pyproject.toml`.
- **Concurrency Selection:** Use `asyncio` (non-blocking I/O) or `concurrent.futures.ThreadPoolExecutor` for I/O-bound concurrency, and `ProcessPoolExecutor` for CPU-bound parallelism (bypassing the GIL on standard CPython).
