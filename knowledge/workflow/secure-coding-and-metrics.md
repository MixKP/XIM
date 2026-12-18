---
title: Coding Standards, Code Review, Software Complexity Metrics & OWASP Secure-by-Design Boundaries
category: workflow
tags:
  [
    security,
    owasp,
    injection,
    ssrf,
    path-traversal,
    secrets,
    metrics,
    cyclomatic-complexity,
    halstead,
    maintainability-index,
    code-review,
    defensive-programming,
  ]
summary: Operationalize coding standards, two-pass code review, quantitative software metrics (McCabe Cyclomatic Complexity, Halstead Volume/Effort, Maintainability Index, Information Flow), and OWASP Secure-by-Design boundaries.
isCore: false
patterns:
  - patternName: Injection & Dynamic Execution Prevention (OWASP Parameterized Boundaries)
    classification: Security & Metrics Practice
    problemSignals:
      [
        sql injection,
        command injection,
        eval dynamic code execution,
        shell true subprocess execution,
        xss unescaped html output,
        untrusted input interpolated into query or command,
      ]
    whenToUse: Strictly separate code from untrusted data across every interpreter boundary—use parameterized SQL queries or ORM bindings, invoke OS binaries via argument arrays (execFile or spawn with shell disabled) instead of shell string interpolation, ban eval and new Function, and contextually escape HTML/XML outputs.
    stopRule: Never build hand-rolled regex blacklists to sanitize SQL or shell strings—use true parameterized APIs and argv arrays at the boundary.
  - patternName: Path Traversal & SSRF Containment
    classification: Security & Metrics Practice
    problemSignals:
      [
        path traversal dot dot slash,
        ssrf server side request forgery,
        untrusted file path join,
        untrusted webhook or redirect url,
        internal metadata endpoint access,
      ]
    whenToUse: Validate every user-supplied filesystem path by resolving canonical absolute paths and verifying containment inside the allowed root directory (rejecting .. escapes and unexpected symlinks), and validate outbound server URLs against explicit scheme/host allowlists blocking loopback and private link-local IP ranges.
    stopRule: Do not rely solely on naive string stripping of ../—always canonicalize with path.resolve and verify the prefix boundary after normalization.
  - patternName: Deny-by-Default Authorization & Secret Hygiene
    classification: Security & Metrics Practice
    problemSignals:
      [
        broken object level authorization bola,
        missing authorization check,
        hardcoded api key or private key in source,
        credential leaked in logs or commit,
        insecure default permission,
      ]
    whenToUse: Enforce deny-by-default authentication and object-level authorization (verifying resource ownership on every mutating or sensitive read), load all credentials from environment variables or a secret manager (never hardcode keys in source or commit .env files—enforced mechanically by xim check), and redact secrets from logs and error payloads.
    stopRule: Never bypass authorization checks on internal helper endpoints or trust client-supplied role/tenant IDs without server-side session verification.
  - patternName: Composite Maintainability Metrics (McCabe CC, Halstead Volume & MI)
    classification: Security & Metrics Practice
    problemSignals:
      [
        halstead volume difficulty effort,
        maintainability index,
        software complexity metrics,
        mccabe cyclomatic complexity formula,
        information flow complexity,
        unmaintainable hotspot module,
      ]
    whenToUse: Quantify structural risk objectively using McCabe Cyclomatic Complexity (M = E - N + 2P or decisions + 1, ceiling <= 20), Control-Flow Nesting (<= 4), Halstead Volume/Difficulty/Effort, Maintainability Index (target MI >= 20), and Henry-Kafura Information Flow (Fan-In/Fan-Out) to prioritize refactoring on proven complexity hotspots.
    stopRule: Never game single metrics by splitting cohesive logic into meaningless 1-line pass-through functions—metrics exist to guide clarity and testability, not vanity scores.
  - patternName: Fail-Safe Defensive Error Handling (Zero Stack/Secret Leaks)
    classification: Security & Metrics Practice
    problemSignals:
      [
        stack trace exposed to external client,
        silent catch swallowing security or parse error,
        fail open authentication error,
        leaking database schema or token in error message,
      ]
    whenToUse: Validate inputs at trust boundaries before side effects, fail closed on authentication/authorization errors, log structured diagnostic context internally with secrets redacted, and return minimal actionable error contracts to external callers without exposing raw stack traces or internal SQL/file paths.
    stopRule: Do not swallow errors in empty catch blocks just to hide stack traces—propagate typed domain errors or handle only explicit expected error codes (such as ENOENT).
---

# Coding Standards, Code Review, Software Complexity Metrics & OWASP Secure-by-Design Boundaries

Grounded in Software Engineering Coding Standards, Peer Code Review discipline, McCabe / Halstead / Maintainability Index / Information Flow metrics, and OWASP Secure Coding practices.

## 1. Coding Standards & Two-Pass Code Review Protocol

Uniform coding standards eliminate cognitive friction across humans and AI agents:

- **Pass 1 (Automated Mechanical Gate — Run Before Requesting Review):**
  1. Formatter (`prettier --check`), strict TypeScript/compiler checks (`tsc --noEmit`), and linter (`eslint --max-warnings 0`).
  2. `xim check` (`xim_verify_changes`): mechanically scans diffs and changed files for secrets (`hardcoded-secret`), dangerous dynamic/shell execution (`dangerous-code-execution`), hexagonal boundary leaks, junk-drawer filenames, lint suppressions, and Phase 3 complexity ceilings (`file <= 650 lines`, `params <= 5`, `nesting <= 4`).
  3. Full automated test suite (`npm test`).
- **Pass 2 (Human / Senior Engineering Review — Small Sliced Diffs):**
  - Verify Requirement & NFR traceability, boundary edge cases, authorization/trust boundaries, error-recovery paths, and Cohesion/Coupling trade-offs.

## 2. Quantitative Software Metrics

### McCabe Cyclomatic Complexity ($M$)

Measures the number of linearly independent execution paths through a function's Control Flow Graph (CFG) — which equals the **minimum number of unit-test paths** required for full branch coverage:

- **Graph Formula:** $M = E - N + 2P$ ($E$ = edges, $N$ = nodes, $P$ = connected components).
- **Shortcut Formula:** $M = 1 + \text{decision points}$ (`if`, `for`, `while`, `case`, `catch`, ternary `?:`, `&&`, `||`).
- **Thresholds:** `1–10` = simple & low risk; `11–20` = moderate (monitor); `> 20` = refactor via Guard Clauses, data-driven lookup tables, or GoF Strategy.

### Halstead Metrics & Maintainability Index (MI)

- **Halstead Base Counts:** Distinct operators ($n_1$), distinct operands ($n_2$), total operators ($N_1$), total operands ($N_2$).
  - Vocabulary $n = n_1 + n_2$, Length $N = N_1 + N_2$
  - **Volume:** $V = N \cdot \log_2(n)$
  - **Difficulty:** $D = \frac{n_1}{2} \cdot \frac{N_2}{n_2}$
  - **Mental Effort:** $E = D \cdot V$
- **Maintainability Index (0–100 scale):** Combines Halstead Volume ($V$), McCabe Cyclomatic Complexity ($CC$), and Lines of Code ($LOC$). Target **$MI \ge 20$** (scores `< 10` flag urgent refactoring; `10–19` warn of rising maintenance cost).
- **Henry-Kafura Information Flow:** Measures module coupling via $(\text{Fan-In} \times \text{Fan-Out})^2$; keep orchestrator `Fan-Out < 6` (`xim arch`).

## 3. OWASP Secure-by-Design Boundary Rules

| Threat Category                  | Vulnerable Anti-Pattern                                            | Required Secure-by-Design Implementation                                           |
| :------------------------------- | :----------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| **SQL / NoSQL Injection**        | String concatenation or template interpolation in queries          | Parameterized queries / prepared statements or typed ORM query builders            |
| **Command / Code Injection**     | Dynamic code evaluation, shell-enabled subprocesses, shell strings | Argument arrays (`execFile` / `spawn` without shell), zero dynamic code evaluation |
| **XSS & Output Injection**       | Unescaped user strings injected into HTML/SVG/XML                  | Contextual HTML/XML escaping (`xmlTextService`) and strict Content-Security-Policy |
| **Path Traversal**               | Joining raw user paths directly without canonical check            | `path.resolve` + verify resolved path stays inside allowed root prefix             |
| **SSRF (Server-Side Fetch)**     | Fetching arbitrary user-supplied URLs from backend servers         | Explicit scheme (`https:`) + host allowlist; block loopback and private IP ranges  |
| **Broken Access Control (BOLA)** | Checking login only without verifying resource ownership           | Deny-by-default AuthN + object-level AuthZ on every read/write operation           |
| **Hardcoded Secrets**            | Embedding private keys, cloud keys, or PATs in source or `.env`    | Load via environment/secret manager; enforced automatically by `xim check`         |
| **Unsafe Error Leakage**         | Returning raw stack traces, SQL errors, or tokens to clients       | Log structured redacted errors internally; return safe minimal client contracts    |
