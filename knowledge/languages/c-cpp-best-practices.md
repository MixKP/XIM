---
title: "C (C17/23) & Modern C++ (C++20/23) Best Practices (RAII, Spans, Sanitizers & CMake)"
category: language
tags: [language, c, cpp, c++, raii, smart-pointers, stl, sanitizers, cmake, systems]
summary: "Comprehensive C17/23 and Modern C++20/23 guide covering RAII & smart pointers, Rule of Zero/Five & move semantics, std::span & safe C buffers (snprintf), STL vector/ranges, std::expected/optional error handling, UB & ASan/UBSan/TSan gates, jthread/scoped_lock concurrency, and header/CMake hygiene."
isCore: false
patterns:
  - patternName: "RAII Resource Ownership & Smart Pointers (std::unique_ptr Over Naked new/delete)"
    classification: C / C++ Idiom
    problemSignals:
      [
        "naked new and delete leaking memory on early return or exception in C++",
        "manual fclose or free missed across error exit paths",
        "overusing std::shared_ptr creating reference cycles when single ownership suffices",
      ]
    whenToUse: "Bind every heap allocation, file descriptor, mutex lock, and socket to a stack RAII owner (`std::unique_ptr`, `std::make_unique`, `std::ifstream`, `std::scoped_lock`), reserving `std::shared_ptr` strictly for genuine shared ownership (paired with `std::weak_ptr` to break cycles)."
    stopRule: "Never write raw `new` or `delete` in modern application C++—use value semantics or `std::make_unique`."
  - patternName: "Rule of Zero / Rule of Five, Move Semantics & Const-Correct Reference Passing"
    classification: C / C++ Idiom
    problemSignals:
      [
        "custom destructor without copy move constructor causing double free in C++",
        "copying large std::string or std::vector by value instead of const reference",
        "returning std::move(local) inhibiting NRVO copy elision",
      ]
    whenToUse: "Follow the **Rule of Zero** by composing RAII members (`std::vector`, `std::string`, `std::unique_ptr`) so the compiler generates safe copy/move/destructors; when writing a low-level resource handle, implement all five (Rule of Five) with `noexcept` moves, pass read-only non-trivial objects by `const T&`, and return locals directly for NRVO."
    stopRule: "Do not pass small trivially copyable types (`int`, `double`, `std::string_view`, `std::span`) by `const&`—pass them by value."
  - patternName: "Bounds-Safe Views (std::span / std::string_view) & Safe C String/Buffer Formatting (snprintf)"
    classification: C / C++ Idiom
    problemSignals:
      [
        "unsafe C gets strcpy strcat sprintf causing stack buffer overflow",
        "C array parameter decaying to pointer breaking sizeof length calculation",
        "dangling std::string_view referencing temporary std::string destroyed at semicolon",
      ]
    whenToUse: "In C++, pass non-owning buffers via `std::span<const T>` and `std::string_view` (ensuring the backing owner outlives the view); in C, always pass explicit `(ptr, len)` pairs, ban `gets`/`strcpy`/`sprintf`, and format with bounds-checked `snprintf` checking return truncation."
    stopRule: "Never store a `std::string_view` or `std::span` as a long-lived struct member unless the owning lifetime is strictly guaranteed."
  - patternName: "Contiguous std::vector Default, reserve() Preallocation & std::ranges Algorithms"
    classification: C / C++ Idiom
    problemSignals:
      [
        "hand-written raw pointer loops instead of STL algorithms or std::ranges",
        "using std::list linked list instead of cache-friendly std::vector",
        "repeated push_back reallocations without reserve when size is known",
      ]
    whenToUse: "Default to `std::vector` (calling `.reserve(n)` when count is known) and `std::array` for fixed sizes, iterate with range-based `for (const auto& item : items)`, and express transforms/filters with `<algorithm>` / `std::ranges`."
    stopRule: "Only choose `std::deque` or `std::list` when profiling proves pointer/iterator stability or front-insertion costs outweigh `std::vector` cache locality."
  - patternName: "Explicit Error Values (std::expected / std::optional / nodiscard) & Exception Safety"
    classification: C / C++ Idiom
    problemSignals:
      [
        "returning magic -1 or nullptr sentinel ignoring error codes in C or C++",
        "throwing exceptions across C ABI extern C boundaries or destructors",
        "unscoped C enum polluting global namespace instead of enum class",
      ]
    whenToUse: 'Use `std::optional<T>` for absence, `std::expected<T, Error>` (C++23) for recoverable domain errors, `[[nodiscard]]` on fallible functions, `enum class` for type-safe enumerations, and never let exceptions cross `noexcept` destructors or `extern "C"` boundaries.'
    stopRule: "Reserve C++ exceptions for truly exceptional failures and keep destructors strictly `noexcept`."
  - patternName: "Zero Undefined Behavior, Checked C Allocations & ASan / UBSan / TSan CI Gates"
    classification: C / C++ Idiom
    problemSignals:
      [
        "unchecked malloc calloc or realloc NULL pointer dereference in C",
        "uninitialized local variables or signed integer overflow Undefined Behavior",
        "shipping C or C++ without -Wall -Wextra -Werror or AddressSanitizer UBSan",
      ]
    whenToUse: "Initialize every variable on declaration, check every C `malloc`/`calloc`/`realloc`/`fopen` return for `NULL` (assigning `realloc` to a temporary pointer first), compile with `-Wall -Wextra -Wpedantic -Wconversion`, and run AddressSanitizer (`ASan`), UndefinedBehaviorSanitizer (`UBSan`), and ThreadSanitizer (`TSan`) in CI."
    stopRule: "Never silence compiler warnings with C-style `(Type)` casts—use `static_cast` or fix the signed/unsigned mismatch."
  - patternName: "Data-Race-Free Concurrency (std::jthread, std::scoped_lock & std::atomic)"
    classification: C / C++ Idiom
    problemSignals:
      [
        "raw std::thread missing join calling std::terminate on destruction",
        "locking two mutexes in inconsistent order causing deadlock",
        "sharing non-atomic mutable flag across threads causing data race UB",
      ]
    whenToUse: "Use C++20 `std::jthread` (auto-joining + `std::stop_token`), acquire multiple mutexes deadlock-free via `std::scoped_lock lock(m1, m2)`, and use `std::atomic<T>` for lock-free flags/counters."
    stopRule: "Never detach background threads (`t.detach()`) that reference local stack or member state whose lifetime can end earlier."
  - patternName: "Header Hygiene (#pragma once, Zero Header using namespace) & Modern Target CMake"
    classification: C / C++ Idiom
    problemSignals:
      [
        "using namespace std inside header file polluting every downstream translation unit",
        "legacy global CMake include_directories instead of target_link_libraries PRIVATE PUBLIC",
        "missing header include guards causing redefinition build errors",
      ]
    whenToUse: "Protect every header with `#pragma once` (or unique include guards), never put `using namespace std;` in headers, include what you use, and author target-based Modern CMake (`target_include_directories`, `target_compile_features`, `PRIVATE`/`PUBLIC`/`INTERFACE`)."
    stopRule: "Avoid `#define` function-like macros in C++ when `constexpr` functions, `inline` variables, or templates provide full type safety."
---

# C (C17/23) & Modern C++ (C++20/23) Best Practices

Grounded in the complete C and C++ curriculum and C++ Core Guidelines. Safe systems code combines **RAII ownership, bounds-checked views/buffers, zero Undefined Behavior verified by Sanitizers, and modern target-based CMake**.

## 1. RAII & Smart Pointers (Zero Naked `new`/`delete`)

```cpp
auto connection = std::make_unique<DbConnection>(config);
```

- Every resource (memory, file handle, lock, socket) belongs to a stack RAII object whose destructor cleans up deterministically on every return or exception path.

## 2. Rule of Zero / Five & Const-Correctness

- Prefer the **Rule of Zero** by composing `std::vector`, `std::string`, and `std::unique_ptr`.
- Pass large read-only objects by `const T&`, pass small trivial values (`int`, `std::string_view`, `std::span`) by value, and never write `return std::move(local);`.

## 3. `std::span` / `std::string_view` & Safe C Buffers (`snprintf`)

- In C, always pair array pointers with an explicit `size_t len` (never `sizeof(param)` on a decayed pointer) and replace `strcpy`/`sprintf`/`gets` with `snprintf` checking for truncation.
- In C++, pass non-owning slices via `std::span<const std::byte>` and `std::string_view`.

## 4. `std::vector` Default & `std::ranges`

- Default to contiguous `std::vector` with `.reserve(expectedCount)` and `<algorithm>` / `std::ranges` over hand-written pointer loops or `std::list`.

## 5. Explicit Errors (`std::optional` / `std::expected` / `[[nodiscard]]`)

- Mark fallible functions `[[nodiscard]]`, use `enum class` instead of unscoped `enum`, and never allow C++ exceptions to cross `extern "C"` or `noexcept` destructors.

## 6. Zero UB, Checked C Allocations & Sanitizers

- Check every `malloc`/`calloc`/`realloc` for `NULL` (saving `realloc` into a temp pointer so failure does not leak the original block).
- Gate CI with `-Wall -Wextra -Wconversion` plus `-fsanitize=address,undefined` (`ASan` + `UBSan`) and `-fsanitize=thread` (`TSan`).

## 7. Concurrency (`std::jthread`, `std::scoped_lock`, `std::atomic`)

- Prefer `std::jthread` with `std::stop_token` over manual `std::thread` joins, and lock multiple mutexes atomically via `std::scoped_lock`.

## 8. Header Hygiene & Modern Target CMake

- Guard every header with `#pragma once`, ban `using namespace std;` in headers, replace C macros with `constexpr`, and wire dependencies via `target_link_libraries(my_lib PRIVATE ...)`.
