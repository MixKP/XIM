---
title: "OWASP Application Security Verification Standard (ASVS 5.0: L1/L2/L3 & V1-V17)"
category: owasp
tags:
  [
    owasp,
    asvs,
    owasp-asvs,
    asvs-5,
    security-verification,
    l1-l2-l3,
    sri,
    jwt-claims,
    tls-1-3,
    webrtc-security,
  ]
summary: Operationalize the official OWASP Application Security Verification Standard (OWASP/ASVS v5.0) across all 17 verification chapters (V1-V17), cumulative L1/L2/L3 assurance levels, Documented Security Decisions, and the ASVS 4.0.3 crosswalk.
isCore: false
patterns:
  - patternName: ASVS 5.0 Verification Levels (L1, L2, L3) & Documented Security Decisions
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        owasp asvs 5.0 l1 l2 l3 verification standard assurance level,
        asvs documented security decisions baseline requirements 345 controls,
        asvs 4.0.3 to 5.0 migration chapter crosswalk security checklist,
      ]
    whenToUse: Select the cumulative OWASP ASVS 5.0 target level (L1 minimum baseline ~70 controls, L2 standard sensitive-data baseline ~253 controls, L3 high-assurance all 345 controls), document explicit chapter-level security decisions (sensitive data inventory, authz policy, allowed upload types, key lifecycle), and omit only non-applicable modular chapters such as WebRTC.
    stopRule: Never treat ASVS 5.0 Level 1 as a black-box-only scan—L1 requires documented security decisions and internal verification alongside automated testing.
  - patternName: Encoding, Sanitization, Input Validation & Business Logic Verification (ASVS V1 & V2)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v1 encoding sanitization contextual output escaping xss injection,
        asvs v2 input validation business logic anti automation race condition,
        server side schema validation strict allowlist sequential workflow integrity,
      ]
    whenToUse: Apply context-specific output encoding and vetted HTML/SVG sanitizers on every sink (V1), enforce strict server-side positive schema validation on all untrusted inputs, and verify business-logic invariants, step ordering, usage quotas, and concurrency/TOCTOU resistance (V2).
    stopRule: Never rely on client-side form constraints or naive regex stripping as a substitute for server-side schema validation and context-aware encoding.
  - patternName: Web Frontend Security - CSP, Subresource Integrity (SRI), Cookies & Origin Separation (ASVS V3)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v3 web frontend security subresource integrity sri external cdn script,
        browser origin separation strict csp nonce hsts httponly samesite cookies,
        cors allowlist csrf defense clickjacking frame-ancestors frontend hardening,
      ]
    whenToUse: Harden browser delivery under ASVS V3 by pinning Subresource Integrity (integrity='sha384-...' and crossorigin='anonymous') on every third-party script or stylesheet, enforcing strict nonce/hash CSP without unsafe-inline or unsafe-eval, setting HttpOnly/Secure/SameSite session cookies, and isolating origins with explicit CORS allowlists and CSRF defenses.
    stopRule: Never load third-party CDN scripts over HTTP(S) without SRI integrity hashes or combine wildcard CORS origins with credentialed requests.
  - patternName: API, Web Service, GraphQL/WebSocket & Safe File Handling Verification (ASVS V4 & V5)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v4 api web service rest graphql grpc websocket content-type schema,
        asvs v5 file handling upload size quota magic bytes path traversal outside webroot,
        api rate limiting query depth limit safe file download content-disposition,
      ]
    whenToUse: Enforce strict Content-Type negotiation, DTO schemas, GraphQL depth/complexity limits, and WebSocket Origin checks on APIs (V4), and isolate untrusted file uploads outside webroot with size quotas, magic-byte inspection, randomized storage keys, and safe Content-Disposition headers (V5).
    stopRule: Never serve uploaded user files directly from an executable or same-origin webroot or trust client-supplied filenames and MIME types.
  - patternName: Authentication, Stateful Session Management & Deny-by-Default Authorization (ASVS V6, V7 & V8)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v6 authentication mfa passkeys webauthn breached password lockout,
        asvs v7 session management rotation idle absolute timeout server revocation,
        asvs v8 authorization deny by default multi tenant object function field access,
      ]
    whenToUse: Verify phishing-resistant MFA/Passkeys, breached-password rejection, and uniform anti-enumeration login flows (V6), enforce high-entropy rotated sessions with server-side invalidation and idle/absolute TTLs (V7), and enforce centralized deny-by-default object, function, and field-level authorization scoped by tenant/owner identity (V8).
    stopRule: Never skip server-side ownership checks on object identifiers or rely on client-side cookie deletion as session revocation.
  - patternName: Self-Contained Tokens (JWT/SAML) & OAuth 2.0/2.1 + OIDC Verification (ASVS V9 & V10)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v9 self-contained tokens jwt ignoreExpiration verify_exp iss aud alg pinning,
        asvs v10 oauth oidc pkce s256 exact redirect_uri iss sub binding,
        jwt signature verification algorithm confusion key pinning token revocation,
      ]
    whenToUse: Validate every self-contained token (JWT/SAML) against pinned asymmetric algorithms, trusted issuer keys, and mandatory exp/nbf/iss/aud/typ claims without disabling expiration checks (V9), and harden OAuth 2.0/2.1 + OIDC with Authorization Code + PKCE (S256), exact redirect_uri matching, state/nonce checks, and canonical iss+sub identity binding (V10).
    stopRule: Never set ignoreExpiration true, verify_exp False, accept alg none, use OAuth Implicit Grant, or match OIDC identities by mutable email addresses alone.
  - patternName: Cryptography, TLS 1.2+/1.3 Communication, Configuration & Data Protection (ASVS V11, V12, V13 & V14)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v11 cryptography aead aes-256-gcm argon2id csprng kms key rotation,
        asvs v12 secure communication tls 1.2 tls 1.3 minVersion deprecated sslv3 tlsv1,
        asvs v13 configuration v14 data protection pii classification no-store caching,
      ]
    whenToUse: Mandate AEAD encryption (AES-256-GCM/ChaCha20-Poly1305), Argon2id password hashing, CSPRNG tokens, and rotatable KMS keys (V11), enforce TLS 1.2+/1.3 with strict certificate validation and zero SSLv3/TLS 1.0/1.1 (V12), harden runtime/CI/container configs (V13), and classify sensitive data with retention limits and Cache-Control no-store (V14).
    stopRule: Never enable deprecated SSLv3, TLS 1.0, or TLS 1.1 protocols, disable TLS certificate checks, or cache sensitive PII responses in shared proxies.
  - patternName: Secure Coding/SBOM Architecture, Security Logging/Errors & WebRTC TURN/DTLS/SRTP (ASVS V15, V16 & V17)
    classification: OWASP Application Security Verification Standard
    problemSignals:
      [
        asvs v15 secure coding architecture sbom dependency inventory mass assignment,
        asvs v16 security logging error handling redacted stack trace audit trail,
        asvs v17 webrtc turn stun dtls srtp relay internal ip static credential,
      ]
    whenToUse: Maintain pinned dependencies, SBOM inventories, safe serialization, and concurrency guards (V15), emit structured tamper-evident security logs with redacted error responses (V16), and for WebRTC workloads block loopback/RFC1918/metadata TURN relays, issue ephemeral HMAC TURN credentials with quotas, protect DTLS private keys with approved ECDHE/AES-GCM and SRTP AEAD profiles, and rate-limit signaling (V17).
    stopRule: Never expose unauthenticated or internal-IP TURN relays, embed static TURN credentials in client code, or leak raw stack traces and credentials in responses or logs.
---

# OWASP Application Security Verification Standard (`ASVS 5.0`)

Grounded in the official **OWASP Application Security Verification Standard** (`OWASP/ASVS` v5.0), structuring **345 testable security requirements** across **17 chapters (`V1`–`V17`)** and **3 cumulative verification levels (`L1`, `L2`, `L3`)**.

## 1. ASVS 5.0 Verification Levels (`L1`, `L2`, `L3`) & Documented Security Decisions

- **Level 1 (`L1` — ~70 Requirements):** Rigorous minimum baseline for _any_ production software. Unlike v4.0, ASVS 5.0 `L1` requires internal design awareness and documented security decisions rather than black-box scanning alone.
- **Level 2 (`L2` — ~253 Cumulative Requirements):** Recommended default for business applications handling sensitive data, PII, authentication, or financial workflows.
- **Level 3 (`L3` — All 345 Cumulative Requirements):** High-assurance standard for critical infrastructure, healthcare, defense, and high-value financial platforms.
- **Documented Security Decisions:** Major ASVS 5.0 chapters open with explicit documentation requirements (sensitive data definitions, authorization model, allowed upload types, cryptographic key lifecycle) so automated tests and audits verify code against concrete architectural commitments.
- **Modular Applicability:** Chapters that do not apply to an architecture (e.g., `V17` WebRTC when no real-time media stack exists) may be formally marked non-applicable without weakening compliance on active chapters.

## 2. Official 17-Chapter Architecture (`V1`–`V17`) & ASVS `4.0.3` Crosswalk

| Chapter | ASVS 5.0 Title                      | Primary Focus Areas                                           | ASVS `4.0.3` Lineage    | OWASP Top 10:2025 Mapping        |
| :------ | :---------------------------------- | :------------------------------------------------------------ | :---------------------- | :------------------------------- |
| `V1`    | Encoding and Sanitization           | Context-aware output encoding, safe DOM/HTML sanitization     | `V5`                    | `owasp-05-2025`                  |
| `V2`    | Validation and Business Logic       | Positive schema validation, workflow order, anti-automation   | `V5`, `V11`             | `owasp-05-2025`, `owasp-06-2025` |
| `V3`    | Web Frontend Security               | CSP, SRI, HSTS, cookies, CORS, CSRF, origin isolation         | `V3`, `V4`, `V14` (NEW) | `owasp-02-2025`, `owasp-08-2025` |
| `V4`    | API and Web Service                 | REST, GraphQL, gRPC, WebSocket, Content-Type, rate limits     | `V13`                   | `owasp-01-2025`, `owasp-02-2025` |
| `V5`    | File Handling                       | Upload quotas, magic bytes, outside webroot, safe downloads   | `V12`                   | `owasp-01-2025`, `owasp-06-2025` |
| `V6`    | Authentication                      | Argon2id, MFA/Passkeys, breached passwords, anti-enumeration  | `V2`                    | `owasp-07-2025`                  |
| `V7`    | Session Management                  | High-entropy IDs, login rotation, timeouts, server revocation | `V3`                    | `owasp-07-2025`                  |
| `V8`    | Authorization                       | Deny-by-default RBAC/ABAC, object/function/field/tenant check | `V4`                    | `owasp-01-2025`                  |
| `V9`    | Self-contained Tokens               | JWT/SAML signature, pinned `alg`, `exp`/`nbf`/`iss`/`aud`     | `V3` (NEW)              | `owasp-07-2025`, `owasp-08-2025` |
| `V10`   | OAuth and OIDC                      | Auth Code + PKCE (`S256`), exact `redirect_uri`, `iss`+`sub`  | `V2`, `V3` (NEW)        | `owasp-07-2025`, `owasp-01-2025` |
| `V11`   | Cryptography                        | AEAD ciphers, CSPRNG, KMS key lifecycle, crypto agility       | `V6`                    | `owasp-04-2025`                  |
| `V12`   | Secure Communication                | TLS 1.2+/1.3 only, cert verification, mTLS, zero SSLv3/TLS1.0 | `V9`                    | `owasp-04-2025`                  |
| `V13`   | Configuration                       | Hardened defaults, secrets hygiene, minimal attack surface    | `V14`                   | `owasp-02-2025`                  |
| `V14`   | Data Protection                     | Data classification, retention, no-store cache, PII scrubbing | `V8`                    | `owasp-04-2025`, `owasp-06-2025` |
| `V15`   | Secure Coding and Architecture      | SBOM, dependencies, deserialization, concurrency, DTO bounds  | `V1`, `V10`, `V14`      | `owasp-03-2025`, `owasp-08-2025` |
| `V16`   | Security Logging and Error Handling | Structured audit logs, redaction, fail-closed zero stack leak | `V7`                    | `owasp-09-2025`, `owasp-10-2025` |
| `V17`   | WebRTC                              | TURN IP/quota isolation, DTLS/SRTP encryption, signal limits  | Brand-new in 5.0        | `owasp-01-2025`, `owasp-04-2025` |

## 3. Encoding, Validation, Business Logic, Web Frontend, APIs & Files (`V1`–`V5`)

- **`V1` (Encoding & Sanitization) & `V2` (Validation & Business Logic):** Encode outputs for their exact destination context (HTML, attribute, JS, URL, SQL parameterization); validate all request inputs server-side with strict positive schemas; verify sequential workflow state transitions and concurrent race-condition safety.
- **`V3` (Web Frontend Security — New Dedicated Chapter):** Enforce strict nonce/hash `Content-Security-Policy` (zero `'unsafe-inline'`/`'unsafe-eval'`), `Strict-Transport-Security`, `HttpOnly; Secure; SameSite` cookies, explicit CORS allowlists, anti-CSRF tokens, and **Subresource Integrity (`integrity="sha384-..."` + `crossorigin="anonymous"`)** on every third-party CDN script or stylesheet.
- **`V4` (API & Web Service) & `V5` (File Handling):** Validate `Content-Type` strictly, cap GraphQL depth/complexity and disable production introspection, enforce WebSocket `Origin` checks over `wss://`, and store uploaded files outside webroot with size quotas, magic-byte validation, randomized object keys, and `Content-Disposition: attachment`.

## 4. Authentication, Sessions, Authorization, Self-Contained Tokens & OAuth/OIDC (`V6`–`V10`)

- **`V6` (Authentication) & `V7` (Session Management):** Use `Argon2id` password hashing, reject breached passwords, enforce MFA/Passkeys on privileged accounts, return uniform login/recovery responses, rotate session IDs on login/privilege change, and enforce server-side logout revocation with idle and absolute timeouts.
- **`V8` (Authorization):** Apply centralized deny-by-default RBAC/ABAC checks across object (`BOLA`/`IDOR`), function (`BFLA`), and field layers, scoping every query by authenticated tenant/owner identity.
- **`V9` (Self-Contained Tokens — New Chapter):** Verify cryptographic signatures on every JWT/SAML token with a pinned algorithm allowlist (`RS256`, `ES256`, `EdDSA`), reject `alg: "none"` and key-confusion attacks, and strictly validate `exp`, `nbf`, `iss`, `aud`, and `typ` claims — **never enable `ignoreExpiration: true` or `verify_exp: False`**.
- **`V10` (OAuth & OIDC — New Chapter):** Require Authorization Code + PKCE (`S256`), ban Implicit Grant (`response_type=token`), enforce exact `redirect_uri` matching, validate `state`/`nonce`, and bind user accounts to immutable `(iss, sub)` pairs rather than mutable email strings.

## 5. Cryptography, Secure Communication, Configuration & Data Protection (`V11`–`V14`)

- **`V11` (Cryptography):** Use AEAD (`AES-256-GCM` or `ChaCha20-Poly1305`) with unique per-message nonces, CSPRNG (`crypto.randomBytes`/`randomUUID`) for tokens/salts, KMS-backed key rotation, and modular cryptographic agility.
- **`V12` (Secure Communication):** Require **TLS 1.2 or TLS 1.3** across external and internal hops with strict certificate verification — **ban `SSLv2`, `SSLv3`, `TLS 1.0`, and `TLS 1.1`** (`minVersion: "TLSv1.2"` or `"TLSv1.3"`).
- **`V13` (Configuration) & `V14` (Data Protection):** Maintain repeatable hardened IaC/container baselines with zero hardcoded secrets, classify sensitive PII/regulated fields, enforce retention/deletion schedules, and emit `Cache-Control: no-store` on sensitive responses.

## 6. Secure Coding/Architecture, Logging/Error Handling & WebRTC Security (`V15`–`V17`)

- **`V15` (Secure Coding & Architecture):** Maintain SBOMs and pinned dependencies, ban unsafe deserializers (`pickle`, `BinaryFormatter`, unsafe `yaml.load`), prevent prototype pollution and mass assignment via explicit DTOs, and guard shared state against concurrency bugs.
- **`V16` (Security Logging & Error Handling):** Log authentication, authorization failures, and administrative mutations in structured tamper-evident logs without secrets/PII; fail closed on exceptions and never leak stack traces externally.
- **`V17` (WebRTC — Brand-New in 5.0):**
  - **`V17.1` (TURN/STUN Relay Security):** Restrict TURN relay destinations to approved external networks — explicitly block loopback (`127.0.0.0/8`, `localhost`), RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and cloud metadata (`169.254.169.254`) to prevent SSRF; issue short-lived HMAC TURN credentials from the backend instead of embedding static credentials in `iceServers`; enforce `user-quota`, `total-quota`, and bandwidth limits.
  - **`V17.2` (Media Encryption — DTLS & SRTP):** Protect DTLS private keys under key-management policy (never hardcoded in images or Git), enforce approved ECDHE/AES-GCM DTLS cipher suites and `SRTP_AEAD_AES_128_GCM` (or approved authenticated SRTP profiles), and validate SRTP authentication tags on every media packet.
  - **`V17.3` (Signaling Protection):** Authenticate and rate-limit WebRTC signaling channels (SDP offers/answers and ICE candidates) to block handshake floods and connection exhaustion.

## 7. Automated Static Scan Rules & CI Verification

`xim scan` (`xim_scan_code`) automatically verifies key OWASP ASVS 5.0 controls alongside Top 10:2025, WSTG, and Cheat Sheet rules:

- `owasp-08-2025-missing-subresource-integrity` (`ASVS 5.0 V3` — External CDN `<script>` without SRI `integrity`)
- `owasp-07-2025-jwt-expiration-ignored` (`ASVS 5.0 V9` — Disabled JWT `exp`/`nbf`/`iss`/`aud` claim verification)
- `owasp-04-2025-deprecated-tls-version` (`ASVS 5.0 V12` — Legacy `SSLv3`, `TLS 1.0`, or `TLS 1.1` protocol configuration)
- `owasp-01-2025-webrtc-turn-exposure` (`ASVS 5.0 V17` — Internal/loopback TURN relay target or static TURN credential)
