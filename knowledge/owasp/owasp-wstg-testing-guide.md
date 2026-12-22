---
title: "OWASP Web Security Testing Guide (WSTG: 12-Category Security Verification)"
category: owasp
tags:
  [
    owasp,
    wstg,
    owasp-wstg,
    web-security-testing,
    security-testing,
    pentest,
    dast,
    api-testing,
    client-security,
  ]
summary: Operationalize the official OWASP Web Security Testing Guide (OWASP/wstg) across all 12 testing categories (WSTG-INFO through WSTG-APIT), turning web, API, business-logic, and client-side verification into deterministic CI security tests and static scan gates.
isCore: false
patterns:
  - patternName: WSTG SDLC Security Testing Framework & Surface Reconnaissance (WSTG-INFO)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-info information gathering reconnaissance attack surface mapping,
        wstg web security testing guide webserver fingerprint metafile leakage robots txt,
        enumerate application entry points execution paths framework banners,
      ]
    whenToUse: Map every application entry point, HTTP route, metafile (robots.txt, sitemap.xml, OpenAPI), and architectural trust boundary before writing security tests, and verify that production responses strip framework/server version banners and source maps (WSTG-INFO-01 through WSTG-INFO-10).
    stopRule: Never treat black-box scanning alone as a complete security test—combine WSTG surface mapping with source-aware white-box tests and architectural threat models.
  - patternName: Configuration, Deployment, HTTP Methods, HSTS & Cloud Storage Testing (WSTG-CONF)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-conf configuration deployment testing http methods hsts subdomain takeover,
        wstg backup unreferenced files admin interface cloud storage bucket audit,
        test http security headers file extensions permissions cross domain policy,
      ]
    whenToUse: Verify that backup/config files and admin interfaces are unreachable externally, unwanted HTTP methods (TRACE/PUT/DELETE) are rejected, HSTS and CSP headers are emitted, dangling DNS/subdomain takeovers are prevented, and cloud storage buckets default to private (WSTG-CONF-01 through WSTG-CONF-11).
    stopRule: Never verify configuration hardening only in development—run automated WSTG-CONF header, method, and IaC/bucket assertions against staging and production baselines.
  - patternName: Identity Provisioning, Account Enumeration & MFA/WebAuthn Authentication Testing (WSTG-IDNT & WSTG-ATHN)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-idnt wstg-athn identity management authentication testing account enumeration,
        wstg weak lockout password reset mfa passkeys webauthn default credentials,
        test uniform login error messages timing browser cache auth bypass,
      ]
    whenToUse: Test registration, role provisioning, login, password reset, MFA, and Passkey/WebAuthn flows to prove zero default credentials, uniform responses/timing against account enumeration, working lockout/backoff throttling, and non-bypassable multi-step authentication (WSTG-IDNT-01..05, WSTG-ATHN-01..12).
    stopRule: Never return distinct error messages or HTTP status codes revealing whether an email or username exists during login or password recovery.
  - patternName: Authorization Matrix, Directory Traversal, Privilege Escalation & IDOR/BOLA Testing (WSTG-ATHZ)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-athz authorization testing directory traversal privilege escalation idor bola,
        wstg role tenant access control matrix horizontal vertical escalation,
        test unauthorized object access path traversal dot dot slash bypass,
      ]
    whenToUse: Build an automated Role x Tenant authorization matrix test suite verifying that anonymous, standard, cross-tenant, and admin identities receive exact 401/403 denials on unauthorized objects (IDOR/BOLA), privileged functions, and path-traversal inputs (WSTG-ATHZ-01 through WSTG-ATHZ-04).
    stopRule: Never validate authorization solely with happy-path admin tests—every sensitive endpoint requires explicit negative cross-tenant and lower-privilege test cases.
  - patternName: Session Management, Cookie Attributes, CSRF, Session Puzzling & JWT Testing (WSTG-SESS)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-sess session management testing cookie attributes fixation puzzling csrf,
        wstg jwt testing logout invalidation session timeout concurrent sessions,
        test httponly secure samesite cookie flags exposed session variables,
      ]
    whenToUse: Verify high-entropy session IDs, HttpOnly/Secure/SameSite cookie flags, session ID rotation on login (anti-fixation), true server-side invalidation on logout and timeout, anti-CSRF enforcement on state mutations, and negative JWT tests for alg none, tampered signatures, and expired/wrong-audience tokens (WSTG-SESS-01 through WSTG-SESS-11).
    stopRule: Never consider client-side cookie deletion a valid logout test—assert that replaying the captured pre-logout token against the server is rejected with 401.
  - patternName: Input Validation, Injection, Verb/Parameter Pollution, HTTP Smuggling & SSTI Testing (WSTG-INPV)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-inpv input validation testing xss sqli ldap xml xxe ssti command injection,
        wstg http verb tampering parameter pollution hpp request smuggling host header,
        test reflected stored xss server side template injection payload boundaries,
      ]
    whenToUse: Exercise every untrusted input channel (query, body, headers, cookies, path params, uploads) against SQL/NoSQL/LDAP/XML/OS-command/SSTI payloads, HTTP verb tampering, duplicate parameter pollution (HPP), Host header poisoning, and HTTP smuggling boundary checks (WSTG-INPV-01 through WSTG-INPV-18).
    stopRule: Never assume frontend form validation protects backend endpoints—execute WSTG-INPV negative payloads directly against HTTP handlers and domain parsers.
  - patternName: Error Handling, Weak Cryptography & Business-Logic Abuse/Race-Condition Testing (WSTG-ERRH, WSTG-CRYP & WSTG-BUSL)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-errh wstg-cryp wstg-busl error handling stack trace weak crypto padding oracle,
        wstg business logic testing workflow circumvention race condition process timing,
        test unexpected file upload usage frequency limit concurrent double spend,
      ]
    whenToUse: Assert that malformed requests return redacted errors with zero stack traces (WSTG-ERRH), verify TLS/cipher hygiene and zero cleartext secrets (WSTG-CRYP), and write automated business-logic abuse tests covering out-of-order workflow steps, concurrent Promise.all race conditions, negative quantities, usage limits, and disallowed upload MIME/magic bytes (WSTG-BUSL-01 through WSTG-BUSL-09).
    stopRule: Never skip concurrency and workflow-skipping tests on financial, inventory, coupon, or approval endpoints where single-request unit tests appear green.
  - patternName: Client-Side DOM/PostMessage/WebSocket/Storage & REST/GraphQL API Testing (WSTG-CLNT & WSTG-APIT)
    classification: OWASP Web Security Testing Guide
    problemSignals:
      [
        wstg-clnt client side testing dom xss clickjacking cors websockets postmessage,
        wstg-clnt-11 postmessage wildcard targetOrigin wstg-clnt-12 localStorage token,
        wstg-apit api security testing graphql introspection batching depth rest mass assignment,
      ]
    whenToUse: Audit client-side DOM sinks, client redirects, CORS policies, Clickjacking frame-ancestors, encrypted wss:// WebSockets with Origin checks, explicit targetOrigin and event.origin validation in postMessage, zero secrets in localStorage/sessionStorage, and REST/GraphQL API controls including disabled production introspection, query depth/cost limits, BOLA, and strict DTO allowlists (WSTG-CLNT-01..13, WSTG-APIT-01..99).
    stopRule: Never pass wildcard '*' to postMessage, store bearer tokens in localStorage, connect to remote unencrypted ws:// endpoints, or leave GraphQL introspection/GraphiQL enabled in production.
---

# OWASP Web Security Testing Guide (`WSTG`)

Grounded in the official **OWASP Web Security Testing Guide** (`OWASP/wstg`), translating all **12 WSTG testing categories** into repeatable V-Model CI security tests, threat-verification checklists, and automated `xim scan` static gates.

## 1. WSTG SDLC Testing Framework & 12-Category Matrix

| #   | Category ID | Official WSTG Chapter                   | Core Test IDs      | Primary OWASP 2025 Mapping       |
| :-- | :---------- | :-------------------------------------- | :----------------- | :------------------------------- |
| 01  | `WSTG-INFO` | Information Gathering                   | `WSTG-INFO-01..10` | `owasp-02-2025`, `owasp-06-2025` |
| 02  | `WSTG-CONF` | Configuration and Deployment Management | `WSTG-CONF-01..11` | `owasp-02-2025`, `owasp-03-2025` |
| 03  | `WSTG-IDNT` | Identity Management Testing             | `WSTG-IDNT-01..05` | `owasp-01-2025`, `owasp-07-2025` |
| 04  | `WSTG-ATHN` | Authentication Testing                  | `WSTG-ATHN-01..12` | `owasp-07-2025`, `owasp-04-2025` |
| 05  | `WSTG-ATHZ` | Authorization Testing                   | `WSTG-ATHZ-01..04` | `owasp-01-2025`                  |
| 06  | `WSTG-SESS` | Session Management Testing              | `WSTG-SESS-01..11` | `owasp-07-2025`, `owasp-02-2025` |
| 07  | `WSTG-INPV` | Input Validation Testing                | `WSTG-INPV-01..18` | `owasp-05-2025`, `owasp-01-2025` |
| 08  | `WSTG-ERRH` | Testing for Error Handling              | `WSTG-ERRH-01..02` | `owasp-10-2025`, `owasp-09-2025` |
| 09  | `WSTG-CRYP` | Testing for Weak Cryptography           | `WSTG-CRYP-01..04` | `owasp-04-2025`                  |
| 10  | `WSTG-BUSL` | Business Logic Testing                  | `WSTG-BUSL-01..09` | `owasp-06-2025`, `owasp-01-2025` |
| 11  | `WSTG-CLNT` | Client-Side Testing                     | `WSTG-CLNT-01..13` | `owasp-05-2025`, `owasp-01-2025` |
| 12  | `WSTG-APIT` | API Testing (REST, GraphQL, SOAP)       | `WSTG-APIT-01..99` | `owasp-01-2025`, `owasp-02-2025` |

## 2. Reconnaissance, Configuration & Identity/Auth Testing (`WSTG-INFO`, `WSTG-CONF`, `WSTG-IDNT`, `WSTG-ATHN`)

- **`WSTG-INFO` (Information Gathering — `01..10`):**
  - Verify `robots.txt`, `sitemap.xml`, HTML comments, source maps, and OpenAPI docs do not leak internal admin paths, secrets, or stack versions (`WSTG-INFO-02`, `WSTG-INFO-03`, `WSTG-INFO-05`, `WSTG-INFO-08`).
  - Inventory all application entry points, HTTP routes, background webhooks, and architecture boundaries (`WSTG-INFO-04`, `WSTG-INFO-06`, `WSTG-INFO-09`).
- **`WSTG-CONF` (Configuration & Deployment — `01..11`):**
  - Confirm `.env`, `.git`, `.bak`, and unreferenced files return `404` (`WSTG-CONF-03`, `WSTG-CONF-04`), admin consoles are network-restricted (`WSTG-CONF-05`), unused HTTP methods (`TRACE`, `PUT`, `DELETE`) are blocked (`WSTG-CONF-06`), `Strict-Transport-Security` is active (`WSTG-CONF-07`), and DNS records / cloud buckets resist subdomain takeover and public listing (`WSTG-CONF-10`, `WSTG-CONF-11`).
- **`WSTG-IDNT` (Identity Management — `01..05`):**
  - Audit role definitions, registration, and provisioning workflows (`WSTG-IDNT-01..03`) and assert identical status codes, bodies, and response timing so attackers cannot enumerate valid accounts (`WSTG-IDNT-04`).
- **`WSTG-ATHN` (Authentication — `01..12`):**
  - Test encrypted credential transport (`WSTG-ATHN-01`), zero default credentials (`WSTG-ATHN-02`), brute-force lockout/backoff (`WSTG-ATHN-03`), authentication schema bypass (`WSTG-ATHN-04`), password policy & reset token expiry (`WSTG-ATHN-07`, `WSTG-ATHN-09`), MFA enforcement (`WSTG-ATHN-11`), and Passkey/WebAuthn origin & challenge verification (`WSTG-ATHN-12`).

## 3. Authorization, Session & Input Validation Testing (`WSTG-ATHZ`, `WSTG-SESS`, `WSTG-INPV`)

- **`WSTG-ATHZ` (Authorization — `01..04`):**
  - Test path traversal / file inclusion (`WSTG-ATHZ-01`), forced browsing (`WSTG-ATHZ-02`), horizontal & vertical privilege escalation (`WSTG-ATHZ-03`), and IDOR/BOLA (`WSTG-ATHZ-04`) using a deterministic **Role x Tenant** integration test matrix.
- **`WSTG-SESS` (Session Management — `01..11`):**
  - Verify `HttpOnly`, `Secure`, and `SameSite` cookie attributes (`WSTG-SESS-02`), session ID rotation upon login to block fixation (`WSTG-SESS-03`), zero session tokens in URLs (`WSTG-SESS-04`), anti-CSRF guards (`WSTG-SESS-05`), server-side revocation on logout and timeout (`WSTG-SESS-06`, `WSTG-SESS-07`), session puzzling resistance (`WSTG-SESS-08`), and JWT negative tests for `alg: "none"`, invalid signatures, and expired/mismatched `iss`/`aud` claims (`WSTG-SESS-10`).
- **`WSTG-INPV` (Input Validation — `01..18`):**
  - Test Reflected/Stored XSS (`WSTG-INPV-01..02`), HTTP verb tampering & parameter pollution (`WSTG-INPV-03..04`), SQL/LDAP/XML/XPath/Code/OS-Command injection (`WSTG-INPV-05..12`), HTTP request splitting/smuggling (`WSTG-INPV-15`), Host header poisoning (`WSTG-INPV-17`), and Server-Side Template Injection (`WSTG-INPV-18`).

## 4. Error Handling, Cryptography & Business-Logic Testing (`WSTG-ERRH`, `WSTG-CRYP`, `WSTG-BUSL`)

- **`WSTG-ERRH` (Error Handling — `01..02`):**
  - Fuzz malformed JSON, invalid types, and forced exceptions to verify custom redacted error responses with correlation IDs and zero leaked stack traces, SQL errors, or internal paths.
- **`WSTG-CRYP` (Weak Cryptography — `01..04`):**
  - Verify TLS 1.2+/1.3 cipher suites (`WSTG-CRYP-01`), AEAD modes preventing padding-oracle attacks (`WSTG-CRYP-02`), zero cleartext transport of credentials or tokens (`WSTG-CRYP-03`), and retirement of MD5/SHA-1/DES/RC4/ECB (`WSTG-CRYP-04`).
- **`WSTG-BUSL` (Business Logic — `01..09`):**
  - Test negative/boundary quantities and forged client prices (`WSTG-BUSL-01..03`), race conditions / TOCTOU double-spend via parallel `Promise.all(...)` bursts (`WSTG-BUSL-04`), per-user usage frequency limits (`WSTG-BUSL-05`), skipping multi-step checkout/approval transitions (`WSTG-BUSL-06`), and uploading polyglot or unexpected MIME/extension files (`WSTG-BUSL-08`).

## 5. Client-Side & API Security Testing (`WSTG-CLNT` & `WSTG-APIT`)

- **`WSTG-CLNT` (Client-Side — `01..13`):**
  - Audit DOM-based XSS and unsafe HTML sinks (`WSTG-CLNT-01..03`), client-side open redirects (`WSTG-CLNT-04`), strict CORS allowlists (`WSTG-CLNT-07`), Clickjacking protection via `CSP frame-ancestors 'none'` (`WSTG-CLNT-09`), TLS-encrypted `wss://` WebSockets with `Origin` validation (`WSTG-CLNT-10`), explicit `targetOrigin` + `event.origin` checks in `window.postMessage` (`WSTG-CLNT-11`), and zero bearer tokens or secrets in `localStorage`/`sessionStorage` (`WSTG-CLNT-12`).
- **`WSTG-APIT` (API Testing — `01..99`):**
  - For GraphQL (`WSTG-APIT-01`): verify schema introspection and GraphiQL/Playground are disabled in production, enforce query depth/complexity limits, bound alias/batching abuse, and verify per-resolver field authorization.
  - For REST/RPC APIs: test BOLA/BFLA, excessive data exposure (DTO response projections), mass assignment via extra JSON fields, rate limiting, and deprecated API version exposure.

## 6. Automated Static Scan Rules & Verification

`xim scan` (`xim_scan_code`) automates static WSTG Client, API, and OWASP checks across `.ts`, `.js`, `.tsx`, `.jsx`, `.html`, `.vue`, `.py`, `.go`, `.java`, `.yml`, `.tf`, and `Dockerfile`:

- **WSTG Client & API Rules:**
  - `owasp-01-2025-wildcard-postmessage` (`WSTG-CLNT-11`)
  - `owasp-02-2025-graphql-introspection-enabled` (`WSTG-APIT-01`)
  - `owasp-04-2025-cleartext-websocket` (`WSTG-CLNT-10` / `WSTG-CRYP-03`)
  - `owasp-07-2025-browser-storage-secret` (`WSTG-CLNT-12` / `WSTG-SESS-04`)
- **Paired Runtime Verification:** Combine `xim scan` on every commit with automated WSTG integration tests (Role x Tenant AuthZ matrix, enumeration uniformity, race-condition `Promise.all` tests) and staging DAST scans (`owasp-devsecops-guideline`).
