---
title: Rust Best Practices (Idiomatic Ownership, Enums & Error Handling)
category: language
tags: [language, rust, ownership, enums, result, newtype, borrowing, clippy]
summary: Deep idiomatic Rust guide covering payload enums, validated newtypes, Result/? without unwrap, borrowed slice signatures, and ownership-first design.
isCore: false
patterns:
  - patternName: Payload Enums & Validated Newtypes
    classification: Rust Idiom
    problemSignals:
      [
        rust struct with many option fields,
        mixing up string ids in rust,
        wildcard match arm hiding new rust enum variant,
      ]
    whenToUse: Model mutually exclusive states with payload-carrying `enum` variants matched exhaustively without catch-all `_`, and wrap domain primitives in zero-cost Newtype structs implementing `TryFrom`.
    stopRule: Avoid wrapping internal local variables in Newtypes when they never cross function or module boundaries.
  - patternName: Typed Result Propagation (? Without unwrap)
    classification: Rust Idiom
    problemSignals:
      [
        unwrap or expect in rust production code,
        stringly typed rust errors,
        panicking on invalid user input in rust,
      ]
    whenToUse: Propagate recoverable failures with `Result<T, E>` and `?`, defining structured domain error enums (`thiserror`) in libraries/core and attaching context (`anyhow`) only at top-level binary boundaries.
    stopRule: Never call `.unwrap()` or `.expect()` on runtime I/O or external inputs—restrict them to tests or provably infallible compile-time invariants.
  - patternName: Borrowed Slice Signatures (&str / &[T])
    classification: Rust Idiom
    problemSignals:
      [
        taking &String or &Vec in rust function parameters,
        excessive .clone() calls to fight borrow checker,
        unnecessary Arc Mutex wrapper,
      ]
    whenToUse: Accept borrowed views (`&str`, `&[T]`, `impl AsRef<Path>`) in function parameters so callers avoid unnecessary heap allocations, and design clear ownership flow instead of scattering `.clone()`.
    stopRule: Accept owned `String` or `Vec<T>` only when the function genuinely needs to take ownership and store or move the value.
---

# Rust Best Practices (Rust API Guidelines & Idiomatic Ownership)

Grounded in the **Rust API Guidelines**, _The Rust Programming Language_, and _Rust for Rustaceans_. Idiomatic Rust uses **algebraic types, ownership, and `Result`** so memory bugs, null dereferences, and unhandled errors fail at compile time.

## 1. Algebraic Enums & Validated Newtypes

Replace bags of `Option<T>` fields with payload-carrying `enum` variants and zero-cost Newtype wrappers validated via `TryFrom`.

```rust
// Anti-pattern: Option bag + raw String primitives
pub struct CommitOutcome {
    pub status: String,
    pub short_sha: Option<String>,
}

// Idiomatic Rust: illegal states cannot compile
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BranchName(String);

impl TryFrom<&str> for BranchName {
    type Error = DomainError;

    fn try_from(raw: &str) -> Result<Self, Self::Error> {
        let trimmed = raw.trim();
        if trimmed.is_empty() || !trimmed.contains('/') {
            return Err(DomainError::InvalidBranch(raw.to_owned()));
        }
        Ok(Self(trimmed.to_owned()))
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CommitOutcome {
    Committed { branch: BranchName, short_sha: String, file_count: usize },
    Noop { branch: BranchName },
}
```

Match domain enums **exhaustively** without a wildcard `_ =>` arm so adding a new variant forces every caller to handle it at compile time.

## 2. Error Handling: `Result<T, E>` + `?` (Zero `.unwrap()` in Production)

- Ban `.unwrap()` and `.expect()` on any fallible I/O, parsing, or user-supplied input.
- In domain and library modules, define typed error enums (`thiserror::Error`) so callers can match specific failure variants.
- At binary/CLI entrypoints, convert errors with rich context (`anyhow::Context`) and print concise diagnostics to `stderr`.

## 3. Borrowing Parameters & Ownership-First Design

- Prefer `&str` over `&String`, `&[T]` over `&Vec<T>`, and `impl AsRef<Path>` over `&PathBuf` in function arguments—this accepts both borrowed and owned callers without extra allocation.
- Do not sprinkle `.clone()` or `Arc<Mutex<T>>` reflexively to silence the borrow checker; first restructure ownership and lifetimes cleanly.

## 4. Standard Traits & Iterator Pipelines

- Implement standard Rust traits (`From`, `TryFrom`, `Display`, `Default`) rather than inventing ad-hoc conversion method names, and mark pure query return types `#[must_use]` when ignoring them indicates a bug.
- Use iterator combinators with `.collect::<Result<Vec<_>, _>>()` for clean fallible transformations, and switch to a plain `for` loop whenever complex control flow reads more clearly.
