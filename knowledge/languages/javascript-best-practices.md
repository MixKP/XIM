---
title: "JavaScript (ES2024+), DOM, BOM, Fetch AJAX, Node.js & jQuery Migration Best Practices"
category: language
tags: [language, javascript, es6, dom, bom, ajax, fetch, json, nodejs, jquery, frontend, backend]
summary: "Comprehensive idiomatic JavaScript guide covering const/let & strict equality, closures/immutability, async/await & abortable Fetch over XHR, XSS-safe DOM/Event Delegation, safe JSON/Intl/URL BOM APIs, ES Modules, Node.js runtime streams/backpressure, and legacy jQuery migration."
isCore: false
patterns:
  - patternName: "Block-Scoped const/let, Strict Equality (===) & Nullish Coalescing (?? / ?.)"
    classification: JavaScript Idiom
    problemSignals:
      [
        "legacy var hoisting bugs or implicit global variables in javascript",
        "loose == coercion bugs treating empty string or 0 as false",
        "using logical || fallback clobbering valid 0 or empty string instead of ??",
      ]
    whenToUse: "Default to `const` (use `let` only on genuine reassignment, never `var`), always compare with strict `===` / `!==`, use `??` for nullish fallbacks (`null`/`undefined` only) and `?.` for safe optional navigation, and keep strict mode enabled via ES Modules."
    stopRule: "Never rely on loose `==` coercion except the intentional `value == null` check (and even there, explicit `value === null || value === undefined` is clearer)."
  - patternName: "Lexical Arrow Functions, Closures, Prototypes & Immutable Array/Object Transforms"
    classification: JavaScript Idiom
    problemSignals:
      [
        "lost this binding inside nested callback function in javascript",
        "mutating shared array in place with sort reverse or splice instead of toSorted",
        "prototype pollution mutating Object.prototype or copying unvalidated __proto__ keys",
      ]
    whenToUse: "Use arrow functions for lexical `this` callbacks, prefer non-mutating ES2023+ transforms (`toSorted`, `toReversed`, `with`, `map`, `filter`, spread), understand closure memory retention, and guard dynamic object merges against `__proto__` / `constructor` prototype pollution (or use `Object.create(null)` / `Map`)."
    stopRule: "Never mutate built-in prototypes (`Array.prototype`, `Object.prototype`) in application or library code."
  - patternName: "Async/Await, Promise Concurrency (all / allSettled) & Abortable Fetch Over XHR AJAX"
    classification: JavaScript Idiom
    problemSignals:
      [
        "legacy XMLHttpRequest callback hell AJAX instead of modern fetch",
        "forgetting response.ok check on fetch because HTTP 404 or 500 does not reject",
        "sequential await in loop when independent requests can run via Promise.all",
        "missing AbortController timeout or cancellation on fetch requests",
      ]
    whenToUse: "Use `async`/`await` with `fetch(url, { signal: AbortSignal.timeout(10_000) })` instead of `XMLHttpRequest`, always check `response.ok` before parsing, run independent I/O concurrently via `Promise.all` (or `Promise.allSettled` for partial-failure resilience), and attach `AbortController` to cancel stale UI requests."
    stopRule: "Never fire an unawaited floating Promise without `.catch(...)` or explicit error handling—unhandled rejections crash Node.js processes."
  - patternName: "XSS-Safe DOM Manipulation (textContent), Event Delegation & Observer APIs"
    classification: JavaScript Idiom
    problemSignals:
      [
        "injecting untrusted user string into element.innerHTML causing DOM XSS",
        "attaching hundreds of click listeners on list items instead of event delegation",
        "polling scroll or resize events instead of IntersectionObserver or ResizeObserver",
      ]
    whenToUse: "Render untrusted text strictly with `textContent` / `createElement` (never `innerHTML` or `document.write`), batch DOM inserts with `DocumentFragment`, attach one delegated listener on a stable parent (`event.target.closest(...)`), and prefer `IntersectionObserver` / `ResizeObserver` / `MutationObserver` over scroll polling."
    stopRule: "Always remove global `window`/`document` listeners (or pass `{ signal: controller.signal }`) and disconnect observers when a widget unmounts."
  - patternName: "Boundary-Safe JSON Parsing, structuredClone & Intl / URL Browser BOM APIs"
    classification: JavaScript Idiom
    problemSignals:
      [
        "uncaught SyntaxError from raw JSON.parse on untrusted storage or network input",
        "using JSON.parse(JSON.stringify(obj)) hack losing Dates Sets Maps instead of structuredClone",
        "hand-rolling URL query string concatenation or currency/date formatting regexes",
      ]
    whenToUse: "Wrap `JSON.parse` at boundaries with `try/catch` and schema validation, deep-clone values with native `structuredClone(...)`, construct URLs and query strings with `new URL()` / `URLSearchParams`, and format dates/numbers/currencies with `Intl.DateTimeFormat` and `Intl.NumberFormat`."
    stopRule: "Never use `eval()` or `new Function()` to parse JSON or expressions."
  - patternName: "Standard ES Modules (import / export), Dynamic import() & Tree-Shakeable Exports"
    classification: JavaScript Idiom
    problemSignals:
      [
        "mixing CommonJS require and ESM import in modern JavaScript packages",
        "massive barrel index.js re-exporting side-effectful modules breaking tree-shaking",
        "eagerly importing heavy rarely used feature modules on initial page load",
      ]
    whenToUse: 'Author modern JavaScript as standard ES Modules (`"type": "module"`) with named exports for reliable tree-shaking, lazy-load heavy optional modules via dynamic `await import(...)`, and avoid side-effectful barrel files.'
    stopRule: "Do not wrap every module in a giant default-exported object literal when named exports let bundlers drop unused code."
  - patternName: "Node.js Runtime Hygiene: node: Built-Ins, Stream pipeline() Backpressure & Graceful Exit"
    classification: JavaScript Idiom
    problemSignals:
      [
        "buffering multi-gigabyte file into RAM with fs.readFile instead of Node.js streams",
        "ignoring stream.pipe error leaks instead of stream/promises pipeline backpressure",
        "unhandled EventEmitter error event crashing Node.js server or missing SIGTERM shutdown",
      ]
    whenToUse: "Import Node.js core modules with explicit `node:` specifiers (`node:fs/promises`, `node:http`, `node:path`), stream large payloads with `stream/promises` `pipeline(...)` for automatic backpressure and error propagation, validate `process.env` at startup, and drain servers cleanly on `SIGINT`/`SIGTERM`."
    stopRule: "Never call synchronous `fs.*Sync` APIs inside live HTTP request handlers—they block the single-threaded Node.js event loop."
  - patternName: "Legacy jQuery Maintenance & Incremental Migration to Native DOM / Fetch"
    classification: JavaScript Idiom
    problemSignals:
      [
        "adding jQuery solely for selectors or $.ajax when querySelector and fetch are native",
        "legacy jQuery .html(userInput) XSS or uncleaned .on() event handler leaks",
        "migrating legacy jQuery codebase to modern ES modules or component framework",
      ]
    whenToUse: "When maintaining legacy jQuery apps, use `.text()` over `.html()`, delegated `$(container).on('click', '.item', handler)` with `.off()` cleanup, and migrate incrementally to native `querySelector` / `classList` / `fetch` (zero jQuery in new projects)."
    stopRule: "Never install jQuery in a new modern web project—native DOM, `fetch`, and CSS transitions replace 99% of jQuery with zero bundle cost."
---

# JavaScript (ES2024+), DOM, BOM, Fetch AJAX, Node.js & jQuery Migration Best Practices

Grounded in the complete JavaScript, HTML DOM, Browser BOM, AJAX, JSON, Node.js, and jQuery curriculum. Modern JavaScript is **strict ES Modules, immutable transforms, abortable `async`/`await` `fetch`, XSS-safe DOM, and stream-safe Node.js**.

## 1. `const`/`let`, Strict Equality (`===`) & Nullish Coalescing (`??` / `?.`)

- Always use `const` by default and `let` only when reassigning; ban `var`.
- Always use strict `===` / `!==` and nullish coalescing (`const page = input.page ?? 1;` so `0` or `""` is preserved).

## 2. Closures, Lexical `this`, Immutability & Prototype Safety

- Prefer ES2023+ non-mutating array methods (`items.toSorted(...)`, `items.toReversed()`, `items.with(i, next)`) over in-place mutation.
- Store untrusted key-value dictionaries in `new Map()` (or `Object.create(null)`) to prevent `__proto__` prototype pollution.

## 3. Async/Await, `Promise.all` & Abortable `fetch` (Zero `XMLHttpRequest`)

```js
export async function fetchOrder(orderId, signal) {
  const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    signal: signal ?? AbortSignal.timeout(10_000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Order request failed with HTTP ${response.status}`);
  }
  return response.json();
}
```

- Run independent async operations concurrently via `Promise.all` or `Promise.allSettled` instead of sequential `await` loops.

## 4. XSS-Safe DOM, Event Delegation & Observers

- Never assign untrusted data to `innerHTML`—always use `element.textContent = value`.
- Attach one delegated listener to a stable container using `event.target.closest("[data-action]")` and pass `{ signal: abortController.signal }` for 1-line teardown.
- Use `IntersectionObserver` and `ResizeObserver` instead of `scroll` / `resize` polling.

## 5. Safe JSON, `structuredClone` & BOM (`URL`, `Intl`, `History`)

- Wrap `JSON.parse` at boundaries in `try/catch` and validate the shape before use.
- Deep-copy structured data via `structuredClone(value)` instead of `JSON.parse(JSON.stringify(value))`.
- Build URLs with `new URL(path, base)` + `URLSearchParams`, and format currencies/dates with `Intl.NumberFormat` / `Intl.DateTimeFormat`.

## 6. ES Modules (`import`/`export`) & Dynamic `import()`

- Set `"type": "module"` in `package.json`, prefer named exports for bundler tree-shaking, and load heavy optional dependencies with `const mod = await import("./heavy.js")`.

## 7. Node.js Core Runtime (`node:`, Streams & Graceful Shutdown)

- Prefix built-ins with `node:` (`import { pipeline } from "node:stream/promises"`).
- Stream large files/HTTP bodies with `pipeline(readable, transform, writable)` instead of buffering with `readFile`, and close servers cleanly on `SIGINT`/`SIGTERM`.

## 8. Legacy jQuery Maintenance & Native Migration

| Legacy jQuery                         | Modern Native JavaScript                          |
| ------------------------------------- | ------------------------------------------------- |
| `$("#app .item")`                     | `document.querySelectorAll("#app .item")`         |
| `$(el).text(val)` / `.addClass("on")` | `el.textContent = val` / `el.classList.add("on")` |
| `$.ajax({ url, method: "POST" })`     | `fetch(url, { method: "POST", signal })`          |
| `$(document).ready(fn)`               | `<script type="module">` or `DOMContentLoaded`    |
