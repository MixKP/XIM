---
title: "OWASP Cheat Sheet Series (Auth, OAuth 2.1, CSP, Crypto, API/K8s & AI Agent Security)"
category: owasp
tags:
  [
    owasp,
    cheatsheet,
    owasp-cheatsheet,
    oauth2,
    pkce,
    csp,
    headers,
    docker-security,
    kubernetes-security,
    prompt-injection,
    ai-agent-security,
  ]
summary: Distill the official OWASP Cheat Sheet Series (OWASP/CheatSheetSeries) into concrete engineering guardrails covering Argon2id password storage, OAuth 2.1 + PKCE, multi-tenant authorization, parameterized SQL/NoSQL, strict nonce CSP headers, TLS/secrets lifecycle, REST/GraphQL/gRPC/Docker/Kubernetes hardening, and LLM Prompt Injection & AI Agent Security.
isCore: false
patterns:
  - patternName: Authentication, Password Storage (Argon2id), MFA & Passkeys Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet password storage argon2id scrypt bcrypt pepper,
        owasp cheatsheet forgot password reset token expiry mfa passkeys,
        credential stuffing prevention uniform login error message,
      ]
    whenToUse: Hash passwords with Argon2id (minimum 19 MiB memory, 2 iterations, 1 parallelism — or scrypt/bcrypt when Argon2id is unavailable), require MFA/Passkeys on privileged flows, issue single-use short-lived CSPRNG password-reset tokens stored hashed, and return uniform error messages/timings across login and recovery.
    stopRule: Never use MD5, SHA-1, unsalted SHA-256, or guessable security-question recovery flows in authentication systems.
  - patternName: OAuth 2.0/2.1 (Authorization Code + PKCE), JWT & Session Management Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        oauth2 pkce implicit grant response_type token authorization code s256,
        owasp cheatsheet jwt revocation short lived access token refresh rotation,
        owasp cheatsheet session management csrf double submit synchronizer token,
      ]
    whenToUse: Mandate OAuth 2.0/2.1 Authorization Code flow with PKCE (code_challenge_method=S256) and exact redirect_uri matching for all clients, retire Implicit Grant (response_type=token), rotate refresh tokens with reuse detection, and pair HttpOnly/Secure/SameSite session cookies with synchronizer-token or Origin-checked CSRF protection.
    stopRule: Never use OAuth 2.0 Implicit Grant (response_type=token), wildcard redirect_uri prefixes, or non-expiring bearer tokens.
  - patternName: Authorization, Multi-Tenant Isolation, BOLA/IDOR & Transaction Authorization Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet authorization multi tenant isolation idor bola,
        owasp cheatsheet transaction authorization step up mfa sensitive action,
        abac rbac centralized policy decision point deny by default,
      ]
    whenToUse: Enforce deny-by-default server-side authorization through centralized RBAC/ABAC policy services, scope every database query by authenticated tenant/owner identity, and require step-up re-authentication (MFA/Passkey) for high-impact transactions such as fund transfers, key rotations, or role grants.
    stopRule: Never rely on opaque UUIDs alone as an access-control boundary without verifying caller ownership on the server.
  - patternName: Injection, Query Parameterization, NoSQL ($where Ban), OS Command & XSS/DOM XSS Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet query parameterization sql injection prepared statement,
        owasp cheatsheet nosql injection mongodb where operator object injection,
        owasp cheatsheet xss dom xss prevention contextual output encoding,
      ]
    whenToUse: Bind all SQL inputs through parameterized queries, ban MongoDB $where JavaScript execution and validate scalar types against operator injection ($ne/$gt), call OS binaries with execFile argv arrays (shell disabled), and apply context-specific output encoding (HTML body, attribute, JS, URL) or vetted DOM sanitizers.
    stopRule: Never allow raw MongoDB $where expressions, string-interpolated SQL/shell commands, or unencoded untrusted strings in DOM sinks.
  - patternName: Content Security Policy (Strict Nonce/Hash CSP) & HTTP Security Headers Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet content security policy csp unsafe-inline unsafe-eval nonce,
        owasp cheatsheet http security headers hsts x-content-type-options referrer-policy,
        clickjacking defense frame-ancestors permissions-policy coop corp,
      ]
    whenToUse: Deploy a strict nonce- or hash-based Content-Security-Policy (object-src 'none', base-uri 'none', frame-ancestors 'none') without 'unsafe-inline' or 'unsafe-eval' in script-src/default-src, and emit Strict-Transport-Security, X-Content-Type-Options nosniff, Referrer-Policy, and Permissions-Policy on every response.
    stopRule: Never weaken script-src or default-src with 'unsafe-inline' or 'unsafe-eval' as a shortcut for inline script migration.
  - patternName: Cryptographic Storage, TLS, Secrets Management & Key Lifecycle Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet cryptographic storage aead aes-256-gcm key rotation kms,
        owasp cheatsheet secrets management vault zero secrets in env git,
        owasp cheatsheet transport layer security tls 1.3 forward secrecy,
      ]
    whenToUse: Encrypt sensitive data at rest using AEAD (AES-256-GCM or ChaCha20-Poly1305) with envelope encryption and KMS-managed rotatable keys, enforce TLS 1.2+/1.3 with forward-secrecy suites, and inject runtime secrets via short-lived OIDC/KMS federation rather than static checked-in credentials.
    stopRule: Never reuse AEAD nonces/IVs under the same key or commit long-lived static secrets into source control or container layers.
  - patternName: API (REST/GraphQL/gRPC), File Upload, Deserialization, XXE, SSRF & Docker/Kubernetes Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        owasp cheatsheet docker security docker.sock non-root read-only rootfs,
        owasp cheatsheet kubernetes security hostNetwork hostPID hostIPC rbac networkpolicy,
        owasp cheatsheet rest graphql grpc microservices file upload xxe ssrf,
      ]
    whenToUse: Harden REST/GraphQL/gRPC APIs with strict DTO allowlists, query depth/rate limits, and mTLS/authn per hop; isolate uploads outside webroot with magic-byte checks; disable XXE and unsafe deserializers; and run minimal non-root containers with read-only rootfs, zero /var/run/docker.sock mounts, and hostNetwork/hostPID/hostIPC disabled.
    stopRule: Never mount /var/run/docker.sock into application pods or enable hostNetwork, hostPID, hostIPC, or privileged containers.
  - patternName: LLM Prompt Injection Prevention & Autonomous AI Agent Security Cheat Sheet
    classification: OWASP Cheat Sheet Series
    problemSignals:
      [
        llm prompt injection ai agent memory poisoning denial of wallet,
        owasp cheatsheet indirect prompt injection untrusted rag tool call hook,
        ai agent least privilege tool access human in the loop hitl budget cap,
      ]
    whenToUse: Separate trusted system instructions from untrusted user/RAG data with strict delimiters and API roles, sanitize indirect remote content, validate model outputs against deterministic schemas, enforce least-privilege tool scoping with independent pre-execution hooks, require Human-in-the-Loop (HITL) approval for destructive/external actions, isolate per-user memory against memory poisoning, and cap agent steps/spend against Denial of Wallet (DoW).
    stopRule: Never trust LLM reasoning alone to enforce authorization, execute irreversible tool calls without deterministic pre-execution/HITL checks, or share unisolated mutable memory across tenants.
---

# OWASP Cheat Sheet Series

Grounded in the official **OWASP Cheat Sheet Series** (`OWASP/CheatSheetSeries`), distilling OWASP's developer-focused defensive recipes across web, API, cryptography, cloud/container, and AI/LLM engineering.

## 1. Cheat Sheet Domain Index & Proactive Controls Matrix

| Domain                        | Key OWASP Cheat Sheets                                                            | Primary Controls                                                  |
| :---------------------------- | :-------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| **Auth & Passwords**          | Authentication, Password Storage, MFA, Forgot Password, Credential Stuffing       | `Argon2id`, MFA/Passkeys, uniform responses, hashed reset tokens  |
| **OAuth 2.1, JWT & Sessions** | OAuth2, JSON Web Token, Session Management, CSRF Prevention                       | Auth Code + PKCE (`S256`), zero Implicit Grant, rotated sessions  |
| **Authorization**             | Authorization, IDOR Prevention, Transaction Authorization                         | Deny-by-default RBAC/ABAC, tenant scoping, step-up MFA            |
| **Injection & XSS**           | Query Parameterization, Injection Prevention, OS Command, XSS & DOM XSS           | Prepared statements, zero `$where`, `execFile`, contextual encode |
| **CSP & HTTP Headers**        | Content Security Policy, HTTP Headers, HSTS, Clickjacking Defense                 | Nonce/hash CSP (zero `unsafe-inline`/`unsafe-eval`), HSTS         |
| **Crypto & Secrets**          | Cryptographic Storage, TLS, Secrets Management, Key Management                    | AES-256-GCM, TLS 1.3, KMS envelope keys, OIDC ephemeral secrets   |
| **APIs, Uploads & Cloud/K8s** | REST, GraphQL, gRPC, File Upload, XXE, SSRF, Docker Security, Kubernetes Security | Schema DTOs, non-root read-only pods, zero `docker.sock` / host   |
| **AI / LLM & Agents**         | LLM Prompt Injection Prevention, AI Agent Security                                | Data/instruction separation, HITL, pre-exec hooks, budget caps    |

## 2. Authentication, Password Storage (`Argon2id`), OAuth 2.1 + PKCE, JWT & Sessions

- **Password Storage:** Use `Argon2id` (minimum `19 MiB` RAM, `2` iterations, `1` parallelism) or `scrypt`/`bcrypt` with unique CSPRNG salts; reject breached passwords and keep credential-recovery tokens single-use, short-lived, and stored hashed.
- **OAuth 2.0 / 2.1:** Require **Authorization Code Grant with PKCE (`code_challenge_method=S256`)** for both public and confidential clients; **ban Implicit Grant (`response_type=token`)**; enforce exact `redirect_uri` matching; issue short-lived access tokens and rotate refresh tokens with reuse detection.
- **Sessions & CSRF:** Issue high-entropy session IDs server-side, rotate on login/privilege change, set `HttpOnly; Secure; SameSite=Lax` (or `Strict`), and pair with synchronizer CSRF tokens or strict `Origin`/`Sec-Fetch-Site` verification.

## 3. Authorization, Multi-Tenant BOLA/IDOR & Transaction Re-Verification

- **Centralized Policy Enforcement:** Evaluate RBAC/ABAC rules in a single trusted server-side policy layer — deny by default.
- **Tenant & Owner Scoping:** Include `tenantId` / `ownerId` predicates directly in repository queries rather than relying on unguessable IDs.
- **Transaction Authorization:** Require step-up MFA or Passkey re-verification for irreversible actions (payouts, IAM role changes, API key creation).

## 4. Parameterized Queries, NoSQL (`$where` Ban), OS Commands & XSS / DOM XSS

- **SQL & NoSQL:** Use prepared statements (`$1`, `?`, `:param`) for SQL; for MongoDB/NoSQL, **forbid `$where` JavaScript execution** and coerce/validate scalar input types with Zod/schemas so JSON objects like `{ "$ne": "" }` cannot inject query operators.
- **OS Commands:** Avoid shells entirely — call `execFile`/`spawn` with a fixed binary path and explicit `args: readonly string[]`.
- **XSS & DOM XSS:** Apply context-aware escaping (HTML body, quoted attribute, JavaScript data, URL scheme allowlist), prefer `textContent`, and sanitize unavoidable rich HTML with a vetted DOM sanitizer.

## 5. Strict Nonce/Hash `Content-Security-Policy` & HTTP Security Headers

- **Strict CSP:** Emit `Content-Security-Policy` with per-request cryptographic nonces or script hashes, `object-src 'none'`, `base-uri 'none'`, and `frame-ancestors 'none'` — **never allow `'unsafe-inline'` or `'unsafe-eval'` in `script-src` or `default-src`**.
- **Baseline Headers:** Emit `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## 6. Cryptography, TLS 1.3, Secrets Management & Key Rotation

- **Transport & Storage:** Enforce TLS 1.2+/1.3 with forward-secrecy ciphers; encrypt sensitive records with AEAD (`AES-256-GCM` or `ChaCha20-Poly1305`) using fresh CSPRNG nonces per encryption.
- **Secrets & Key Lifecycle:** Use envelope encryption backed by a KMS/secret manager with scheduled key rotation, zero hardcoded secrets in Git or Docker images, and ephemeral OIDC workload identities in CI/CD.

## 7. REST/GraphQL/gRPC APIs, Uploads, Deserialization, XXE, SSRF & Docker/Kubernetes

- **APIs:** Enforce explicit input/output DTO schemas (preventing mass assignment and excessive data exposure), per-client rate limits, GraphQL query depth/complexity bounds + disabled production introspection, and mTLS/authn between internal microservices.
- **Uploads, XXE, Deserialization & SSRF:** Validate upload size + magic bytes and store outside webroot; disable XML DTD/external entities; ban `pickle`/`BinaryFormatter`/unsafe `yaml.load`; allowlist outbound SSRF destinations and block RFC1918 + `169.254.169.254`.
- **Docker & Kubernetes Hardening:** Use pinned minimal multi-stage images, run non-root with `readOnlyRootFilesystem: true`, drop Linux capabilities (`ALL`), enforce K8s RBAC + `NetworkPolicy`, and **never mount `/var/run/docker.sock` or enable `hostNetwork: true`, `hostPID: true`, or `hostIPC: true`**.

## 8. LLM Prompt Injection Prevention & Autonomous AI Agent Security

- **Instruction vs. Data Separation:** Never concatenate raw user input or retrieved RAG documents directly into trusted system prompts; isolate untrusted data via API message roles, structural delimiters, and indirect-content sanitization (stripping hidden markup/off-page instructions).
- **Deterministic Output & Pre-Execution Hooks:** Validate LLM outputs against strict JSON Schemas before downstream use, and enforce tool-call argument validation, allowlists, and authorization in deterministic **pre-execution hooks outside the LLM**.
- **Least-Privilege Agent Tools & HITL:** Grant each AI agent the minimal read/write tool subset required for its task, and mandate **Human-in-the-Loop (HITL)** confirmation for destructive, financial, privilege-changing, or externally visible actions.
- **Memory Isolation, DoW Caps & Multi-Agent Integrity:** Isolate and sanitize persistent agent memory per tenant/session to prevent **Memory Poisoning**, enforce strict step/token/cost budgets against **Denial of Wallet (DoW)** loops, and validate/sign inter-agent messages.

## 9. Automated Static Scan Rules & Verification

`xim scan` (`xim_scan_code`) enforces key OWASP Cheat Sheet rules automatically:

- `owasp-02-2025-csp-unsafe-script` (_Content Security Policy Cheat Sheet_)
- `owasp-02-2025-docker-socket-or-host-namespace` (_Docker & Kubernetes Security Cheat Sheets_)
- `owasp-05-2025-nosql-where-injection` (_Injection Prevention & NodeJS Security Cheat Sheets_)
- `owasp-07-2025-oauth-implicit-grant` (_OAuth2 Cheat Sheet_)
