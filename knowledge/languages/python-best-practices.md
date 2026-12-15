---
title: Python Best Practices (Modern Idiomatic Python 3.12+ & PEP 8/20)
category: language
tags: [language, python, pep8, typing, protocol, dataclasses, pydantic, pathlib]
summary: Deep idiomatic Python 3.12+ guide covering frozen dataclasses, structural Protocol typing, Pydantic boundaries, context managers, and avoiding non-Pythonic Java-in-Python slop.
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
    whenToUse: Parse untrusted external payloads (JSON, HTTP, env) once at the edge with Pydantic or explicit parsers, and pass immutable `@dataclass(frozen=True, slots=True)` domain objects internally.
    stopRule: Avoid wrapping simple 1-field primitives in heavy BaseModel classes inside tight inner loops.
  - patternName: Structural Subtyping with typing.Protocol
    classification: Python Idiom
    problemSignals:
      [
        deep abc abstract base class hierarchy in python,
        coupling adapters to base class inheritance,
        duck typing without static type checking,
      ]
    whenToUse: Define small structural interfaces using `typing.Protocol` so adapters satisfy contracts by implementing matching methods without inheriting from a base class.
    stopRule: Use `abc.ABC` only when concrete template behavior or runtime `isinstance` registration is genuinely required.
  - patternName: Context Managers & Narrow Exception Chaining
    classification: Python Idiom
    problemSignals:
      [
        bare except pass in python,
        manual file open and close without with,
        swallowing original exception traceback,
      ]
    whenToUse: Manage files, locks, DB sessions, and HTTP clients via `with` / `async with`, catch only narrow expected exceptions, and preserve causality using `raise DomainError(...) from err`.
    stopRule: Keep `try` blocks tightly scoped around the single fallible statement—never wrap 30 lines of logic in one broad `try/except`.
---

# Python Best Practices (Modern Idiomatic Python 3.12+)

Grounded in **PEP 8**, **PEP 20 (_The Zen of Python_)**, and modern typed Python 3.12+. Idiomatic Python is **explicit, flat, statically typed at boundaries, and free of Java-style boilerplate**.

## 1. Pythonic Data Modeling Over `dict[str, Any]` Bags & Java Getters

Never pass untyped `dict[str, Any]` objects across business logic, and never write Java-style `get_email()` / `set_email()` methods.

```python
# Anti-pattern: untyped dict bag or Java-style mutable getter/setter class
def create_invoice(payload: dict) -> dict:
    return {"total": payload["price"] * payload["qty"]}

# Idiomatic Python 3.12+: immutable dataclass + explicit types
from dataclasses import dataclass
from decimal import Decimal

@dataclass(frozen=True, slots=True)
class InvoiceLine:
    sku: str
    unit_price: Decimal
    quantity: int

    def __post_init__(self) -> None:
        if self.quantity <= 0:
            raise ValueError("quantity must be positive")

    @property
    def subtotal(self) -> Decimal:
        return self.unit_price * self.quantity
```

## 2. Modern Type Hints & `typing.Protocol` Structural Subtyping

- Use PEP 604 unions (`User | None`) instead of legacy `Optional[User]` and built-in generics (`list[str]`, `dict[str, int]`).
- Accept read-only abstract collections (`collections.abc.Sequence[T]`, `Mapping[K, V]`) in function parameters rather than concrete `list[T]`/`dict[K, V]` when you only iterate or read.
- Define ports with `typing.Protocol` (structural duck-typing verified by `mypy`/`pyright`) instead of forcing adapters to inherit from `abc.ABC`.

```python
from collections.abc import Sequence
from typing import Protocol

class KnowledgeStore(Protocol):
    def find_by_slug(self, slug: str) -> str | None: ...

def summarize_slugs(store: KnowledgeStore, slugs: Sequence[str]) -> list[str]:
    return [content for slug in slugs if (content := store.find_by_slug(slug)) is not None]
```

## 3. Avoid Classic Python Footguns

- **Never use mutable default arguments:** write `tags: Sequence[str] | None = None`, NEVER `tags: list[str] = []`.
- **Use `pathlib.Path`** instead of string concatenation or `os.path.join`.
- **Zero import-time side effects:** never open DB connections, read env/files, or run CLI logic at module top-level (guard scripts with `if __name__ == "__main__":`).

## 4. Resource Safety & Readability Limits for Comprehensions

- Always manage files, network clients, locks, and DB transactions via `with` / `async with` (or `@contextlib.contextmanager`).
- Keep list/dict/generator comprehensions to **1–2 simple clauses**; if a comprehension nests multiple loops or complex conditionals, replace it with a named helper function or plain `for` loop.

## 5. Narrow Exception Handling & Chaining

- Ban bare `except:` and broad `except Exception: pass`.
- Catch the narrowest expected exception (`FileNotFoundError`, `KeyError`, `ValueError`) around the exact operation that can fail, and preserve cause with `raise ConfigLoadError(f"invalid config: {path}") from err`.
