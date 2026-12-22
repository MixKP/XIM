---
title: Cybersecurity Fundamentals, Threat Modeling & Defensive AppSec Hardening
category: workflow
tags:
  [
    cybersecurity,
    appsec,
    threat-modeling,
    cia-triad,
    csrf,
    session-security,
    cryptography,
    network-security,
    dos-protection,
    audit-logging,
  ]
summary: Operationalize defensive cybersecurity engineering across the CIA Triad, 5-phase kill-chain threat modeling, session/CSRF/SSRF/XXE/prototype-pollution hardening, modern cryptography, DoS resilience, and tamper-evident audit logging.
isCore: false
patterns:
  - patternName: CIA Triad, OWASP Top 10:2025 & 5-Phase Kill-Chain Threat Modeling (Supply Chain & Exception Defense)
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        owasp top 10 2025 a01 a02 a03 a10 security taxonomy,
        a03 2025 software supply chain failures unpinned action curl pipe bash,
        a10 2025 mishandling exceptional conditions fail open stack trace leak,
        cia triad confidentiality integrity availability threat modeling,
        reconnaissance footprinting information disclosure banner leak,
        user account enumeration timing attack error message leak,
        port scanning attack surface reduction exposed internal service,
        covering tracks log tampering persistence defense,
      ]
    whenToUse: Model every external entry point against OWASP Top 10:2025 (A01 Broken Access Control including SSRF, A02 Security Misconfiguration, A03 Software Supply Chain Failures, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging and Alerting Failures, A10 Mishandling of Exceptional Conditions) and the CIA Triad—pin CI/dependency supply chains, fail closed with structured diagnostics instead of failing open or leaking stack traces, and minimize attack surface.
    stopRule: Never rely on security-by-obscurity alone; combine minimal public metadata with strict authentication, authorization, and runtime isolation.
  - patternName: Session Hijacking Prevention, Cookie Hardening & CSPRNG Token Lifecycle
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        session hijacking cookie side-jacking session fixation,
        cookie missing httponly secure samesite flags,
        predictable math random session token otp nonce,
        long-lived session never rotated on login or logout,
      ]
    whenToUse: Protect authenticated sessions against passive sniffing, XSS theft, and session fixation by regenerating session identifiers immediately upon login or privilege change, setting HttpOnly, Secure, and SameSite=Lax (or Strict) on all auth cookies, enforcing bounded idle and absolute TTLs with server-side revocation, and generating all tokens/OTPs/nonces exclusively via CSPRNG (crypto.randomBytes, crypto.randomUUID, or Python secrets).
    stopRule: Never store bearer JWTs or refresh tokens in localStorage or generate security tokens with Math.random().
  - patternName: CSRF, Clickjacking, Open Redirect & HTTP Security Headers Hardening
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        csrf cross site request forgery state changing endpoint,
        open redirect unvalidated next return url query parameter,
        clickjacking missing csp frame-ancestors security headers,
        permissive wildcard cors origin with credentials true,
      ]
    whenToUse: Defend browser-authenticated state-changing endpoints (POST/PUT/PATCH/DELETE) with SameSite=Lax/Strict cookies plus unpredictable anti-CSRF tokens or strict Origin/Sec-Fetch-Site verification, enforce Content-Security-Policy (with frame-ancestors 'none'), HSTS, and X-Content-Type-Options nosniff, never combine CORS origin '*' with credentials true, and validate redirect URLs against relative-path checks or a strict host allowlist.
    stopRule: Never accept arbitrary external URLs in post-login redirect parameters or rely solely on Referer headers for CSRF protection.
  - patternName: Web & API Boundary Hardening (SSRF, Path Traversal, XXE, Prototype Pollution & Mass Assignment)
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        ssrf server side request forgery cloud metadata 169.254.169.254,
        xxe xml external entity dtd resolution parser,
        prototype pollution __proto__ constructor merge untrusted object,
        mass assignment over-posting unvalidated request body fields,
        path traversal file read req params query,
      ]
    whenToUse: Validate every server-side outbound URL (https only, allowlisted hosts, blocking loopback, RFC1918 private networks, and 169.254.169.254 cloud IMDS), canonicalize filesystem paths with path.resolve plus root-prefix verification, disable DTD and external entities in XML parsers (XXE), reject '__proto__', 'constructor', and 'prototype' keys on untrusted objects, and validate inbound DTOs with explicit allowlist schemas (Zod or whitelist pipes) to prevent mass assignment.
    stopRule: Never pass raw req.body into ORM updates or fetch(req.query.url) without explicit schema and destination validation.
  - patternName: Modern Cryptography, Password KDFs & Verified Transport (TLS / JWT)
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        weak cipher des 3des rc4 ecb mode encryption,
        weak password hash md5 sha1 unsalted sha256,
        tls certificate verification disabled rejectUnauthorized false,
        jwt algorithm none unverified jwt decode signature bypass,
      ]
    whenToUse: Enforce TLS 1.2+/1.3 with strict certificate validation across all client and server hops, use AEAD ciphers (AES-256-GCM or ChaCha20-Poly1305) with unique random IVs/nonces, hash user passwords strictly with Argon2id, scrypt, or bcrypt, compare MACs/tokens in constant time (timingSafeEqual), and verify JWTs with pinned explicit algorithms (never 'none' or raw decode).
    stopRule: Never disable TLS certificate verification in production or roll custom encryption primitives instead of vetted standard-library AEAD/KDF APIs.
  - patternName: DoS / Brute-Force Resilience, Network Segmentation & Tamper-Evident Audit Logging
    classification: Cybersecurity & AppSec Defense
    problemSignals:
      [
        dos ddos brute force credential stuffing missing rate limit,
        unbounded payload size timeout redos resource exhaustion,
        tamper evident security audit log injection secret redaction,
        network segmentation least privilege firewall egress control,
      ]
    whenToUse: Protect availability and detect intrusion attempts with layered rate limiting and exponential backoff on auth/OTP/search endpoints, strict request body size, query depth, and timeout limits, bounded linear-time regexes (preventing ReDoS), default-deny network segmentation, and append-only tamper-evident audit logs that strip control/newline characters (log-injection prevention) and redact secrets/PII.
    stopRule: Never expose unbounded public endpoints without rate limits and payload caps, and never write raw passwords, tokens, or unescaped user newlines into application logs.
---

# Cybersecurity Fundamentals, Threat Modeling & Defensive AppSec Hardening

A strictly defensive, Secure-by-Design engineering playbook aligned with **OWASP Top 10:2025** and core cybersecurity engineering controls (CIA Triad, 5-Phase Kill-Chain Threat Modeling, Supply Chain Hardening, Web/API/Network/Cloud Defense, Cryptography, and Fail-Closed Exception Handling).

## 1. Official OWASP Top 10:2025 Taxonomy & Controls

- **A01:2025 Broken Access Control (includes SSRF):** Enforce deny-by-default object-level authorization, strict CORS allowlists, canonicalized path-traversal containment, safe redirects, and outbound SSRF allowlists blocking loopback/private/cloud-metadata IPs.
- **A02:2025 Security Misconfiguration:** Harden session cookies (`HttpOnly`, `Secure`, `SameSite`), disable XML DTD/external entities (XXE), strip server banners, and remove default/debug settings.
- **A03:2025 Software Supply Chain Failures:** Pin GitHub Actions to immutable versions or commit SHAs, lock dependency manifests with zero floating `"latest"`/`http://` specs, ban `curl | bash` remote script execution, and audit transitive vulnerabilities (`npm audit`, Trivy, Socket).
- **A04:2025 Cryptographic Failures:** Never store secret files or hardcoded keys in Git; enforce TLS 1.2+/1.3 with certificate validation, AEAD ciphers (`AES-256-GCM`/`ChaCha20-Poly1305`), CSPRNG randomness, and `Argon2id`/`scrypt` password KDFs.
- **A05:2025 Injection:** Use parameterized SQL queries, argument-array process execution (`execFile`), contextual output escaping/DOM sanitizers (never `eval`, `.innerHTML`, or single-pass `<script>` regex stripping).
- **A06:2025 Insecure Design:** Perform threat modeling upfront, keep CSRF protection enabled, and store uploaded files outside web-served public roots with randomized object keys.
- **A07:2025 Authentication Failures:** Verify JWT signatures with pinned strong algorithms (never `"none"`), regenerate sessions on login, and throttle brute-force attempts.
- **A08:2025 Software or Data Integrity Failures:** Ban unsafe binary deserialization (`pickle.loads`, `BinaryFormatter`, unsafe `yaml.load`), verify data/token signatures, and block `__proto__` prototype pollution.
- **A09:2025 Security Logging and Alerting Failures:** Emit tamper-evident structured security audit events with alerting while redacting passwords/tokens/PII and stripping control newlines.
- **A10:2025 Mishandling of Exceptional Conditions:** Fail closed on auth/validation exceptions (never `catch { return true; }`), never swallow or ignore caught error context, and never expose raw `error.stack` to external clients.

## 2. CIA Triad & 5-Phase Kill-Chain Threat Modeling

Evaluate every new feature, API, and infrastructure boundary against the **CIA Triad**:

- **Confidentiality:** Enforce deny-by-default authentication, object-level authorization (BOLA/IDOR checks), encryption in transit/at rest, and least-privilege secret access.
- **Integrity:** Validate all inputs against strict schemas, verify cryptographic signatures (JWT/webhooks), and protect state transitions from unauthorized tampering.
- **Availability:** Enforce rate limits, timeouts, payload bounds, circuit breakers, and graceful degradation under load.

Map defenses directly to the **5 Attack Phases**:

1. **Reconnaissance (Footprinting Defense):** Disable `X-Powered-By` and server version banners, never expose stack traces or internal SQL/paths in HTTP responses, and keep public metadata minimal.
2. **Scanning & Enumeration Defense:** Close unused ports, avoid exposing internal admin/debug services on `0.0.0.0`, and return uniform error messages and constant-time checks on login/password-reset flows to block account enumeration.
3. **Exploitation Defense:** Eliminate injection, broken auth, SSRF, XXE, path traversal, and unsafe deserialization at trust boundaries (`xim_scan_code`).
4. **Persistence Defense:** Run services with non-root UIDs, read-only root filesystems, immutable container images, and short-lived scoped credentials.
5. **Covering-Tracks Defense:** Ship structured security audit events (auth failures, privilege escalations, secret rotations) to append-only centralized logging outside the workload's write perimeter.

## 3. Session Hijacking, Cookie Hardening & Token Lifecycle

- **Session Fixation Defense:** Always regenerate session IDs immediately after login, MFA step-up, or role change, and invalidate the prior identifier.
- **Cookie Security Flags:** Set `HttpOnly: true`, `Secure: true`, and `SameSite: "lax"` (or `"strict"` for high-privilege consoles) on every session or auth cookie.
- **Cryptographic Randomness:** Generate session IDs, CSRF tokens, password-reset codes, and nonces exclusively with CSPRNG APIs (`crypto.randomBytes`, `crypto.randomUUID`, `crypto.getRandomValues`, or Python `secrets`)—never `Math.random()`.
- **Bounded Lifetimes:** Enforce both idle timeouts and absolute session expiration, with immediate server-side revocation on logout or password change.

## 4. CSRF, Clickjacking, Open Redirect & HTTP Security Headers

- **CSRF Defense-in-Depth:** Pair `SameSite=Lax|Strict` cookies with unpredictable per-session anti-CSRF tokens (compared via `timingSafeEqual`) or strict `Origin` / `Sec-Fetch-Site` verification on all state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`).
- **CORS Hygiene:** Never combine `Access-Control-Allow-Origin: *` (`origin: "*"`) with `Access-Control-Allow-Credentials: true` (`credentials: true`); always use an explicit origin allowlist.
- **Open Redirect Containment:** Restrict post-login `next` / `redirect` parameters to safe relative paths (`target.startsWith("/") && !target.startsWith("//")`) or a strict allowlisted hostname set.
- **Security Headers:** Emit `Content-Security-Policy` (including `frame-ancestors 'none'` against clickjacking), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.

## 5. Web & API Boundary Hardening (SSRF, Path Traversal, XXE, Prototype Pollution & Mass Assignment)

- **SSRF Prevention:** Before making server-side HTTP requests (`fetch`, `axios`, `requests`) to user-influenced URLs, parse with `new URL()`, enforce `https:`, verify hostnames against an explicit allowlist, and block loopback (`127.0.0.0/8`, `::1`), RFC1918 private ranges, and cloud instance metadata (`169.254.169.254`).
- **Path Traversal Prevention:** Resolve canonical paths via `path.resolve(baseDir, input)` and verify `path.relative(baseDir, resolved)` neither starts with `..` nor is absolute before reading or writing files.
- **XXE Prevention:** Disable XML DTDs and external entity resolution in every XML parser (`resolve_entities=False`, `noent: false`, `disallow-doctype-decl=true`).
- **Prototype Pollution & Mass Assignment:** Reject `__proto__`, `constructor`, and `prototype` keys when merging untrusted objects, and validate inbound request bodies through explicit allowlist DTO schemas (`zod` or `ValidationPipe({ whitelist: true })`).

## 6. Modern Cryptography, Password KDFs & TLS Transport

- **Transport Security:** Enforce TLS 1.2+/1.3 everywhere and never disable certificate verification (`rejectUnauthorized: false`, `NODE_TLS_REJECT_UNAUTHORIZED="0"`, `verify=False`, `InsecureSkipVerify: true`).
- **Symmetric Encryption:** Use authenticated encryption (`AES-256-GCM` or `ChaCha20-Poly1305`) with a fresh random IV/nonce per message; ban `DES`, `3DES`, `RC4`, and `ECB` modes.
- **Password Storage:** Hash passwords with memory-hard KDFs (`Argon2id`, `scrypt`, or `bcrypt`); never store plaintext or raw `MD5`/`SHA-1`/`SHA-256` password digests.
- **JWT Verification:** Always verify signatures via `jwt.verify()` with pinned expected algorithms (e.g., `RS256` or `EdDSA`), explicitly rejecting `alg: "none"` and validating `iss`, `aud`, and `exp`.

## 7. DoS / Brute-Force Resilience, Network Segmentation & Tamper-Evident Audit Trails

- **Rate Limiting & Resource Bounds:** Apply IP + account rate limits with exponential backoff on authentication, OTP, and expensive query endpoints; enforce strict HTTP body size limits, request timeouts, pagination caps, and linear-time regexes (preventing ReDoS).
- **Network & Runtime Segmentation:** Isolate databases, caches, and internal queues in private subnets with default-deny egress/ingress rules and least-privilege IAM roles.
- **Tamper-Evident Logging & Log-Injection Prevention:** Log authentication decisions, authorization denials, and configuration mutations with correlation IDs; sanitize `\r`/`\n` control characters from user fields and redact secrets/PII before writing logs.
