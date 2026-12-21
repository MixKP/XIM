---
title: "PHP 8.3+ Best Practices (strict_types, PDO Prepared Statements, Composer & Web Security)"
category: language
tags: [language, php, pdo, mysql, composer, psr-12, security, backend]
summary: "Comprehensive modern PHP 8.3+ guide covering declare(strict_types=1) & readonly/enums, Composer PSR-4 & DI over superglobals, real PDO prepared statements, password_hash/sessions/CSRF, UTF-8 htmlspecialchars & safe uploads, strict === / match, JSON_THROW_ON_ERROR & PSR-3 logging, and PHPUnit/Pest testing."
isCore: false
patterns:
  - patternName: "declare(strict_types=1), Readonly Classes, Backed Enums & Explicit Boundary Types"
    classification: PHP Idiom
    problemSignals:
      [
        "missing declare(strict_types=1) allowing silent PHP string-to-int coercion",
        "untyped PHP function parameters and associative array bags instead of readonly DTOs",
        "magic status strings instead of PHP 8.1+ backed enum",
      ]
    whenToUse: "Place `declare(strict_types=1);` at the top of every PHP file, type all parameters, properties, and return types explicitly, and model domain values with `readonly class` DTOs and backed `enum`s."
    stopRule: "Avoid untyped nested associative arrays (`array<string, mixed>`) across module boundaries when a `readonly class` makes invariants explicit."
  - patternName: "Composer PSR-4 Autoloading, Constructor Property Promotion & DI Over Superglobals"
    classification: PHP Idiom
    problemSignals:
      [
        "manual require_once file chains instead of Composer PSR-4 autoloading",
        "reading $_GET $_POST $_SERVER globals directly inside domain or service classes",
      ]
    whenToUse: "Manage dependencies and autoloading with Composer (`psr-4`), follow PSR-12 formatting, use PHP 8 constructor property promotion (`public function __construct(private readonly OrderRepo $repo)`), and wrap superglobals (`$_GET`, `$_POST`, `$_SERVER`) once at the HTTP edge into a PSR-7 Request or typed DTO."
    stopRule: "Never access `$_POST`, `$_GET`, `$_SESSION`, or `$GLOBALS` inside business logic or repositories."
  - patternName: "Real PDO Prepared Statements (EMULATE_PREPARES = false) & Transaction Safety"
    classification: PHP Idiom
    problemSignals:
      [
        "interpolating PHP variable into SQL query string causing SQL injection",
        "PDO default ATTR_EMULATE_PREPARES true weakening prepared statement isolation",
        "deprecated ext/mysql or unchecked PDO errors silently failing",
      ]
    whenToUse: "Configure PDO with `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION` and `PDO::ATTR_EMULATE_PREPARES => false`, bind every parameter via `?` or `:name` placeholders, and wrap multi-query mutations in `$pdo->beginTransaction()` / `commit()` / `rollBack()`."
    stopRule: "Never concatenate user input into SQL `ORDER BY` or table names—validate dynamic identifiers against an explicit allowlist."
  - patternName: "Argon2id / Bcrypt password_hash(), Session Regeneration & CSRF Token Verification"
    classification: PHP Idiom
    problemSignals:
      [
        "hashing passwords with md5 or sha1 instead of password_hash",
        "missing session_regenerate_id(true) after login allowing session fixation",
        "state-changing POST form lacking hash_equals CSRF token check",
      ]
    whenToUse: "Hash passwords strictly with `password_hash($pw, PASSWORD_DEFAULT)` and verify with `password_verify(...)`, configure session cookies (`httponly`, `secure`, `samesite => 'Lax'`), call `session_regenerate_id(true)` on privilege changes, and validate CSRF tokens via `hash_equals(...)`."
    stopRule: "Never compare secrets, API keys, or CSRF tokens with `===`—always use constant-time `hash_equals(...)`."
  - patternName: "Context-Aware Escaping (htmlspecialchars UTF-8) & Validated Out-of-Webroot File Uploads"
    classification: PHP Idiom
    problemSignals:
      [
        "echoing raw user input in PHP template without htmlspecialchars causing XSS",
        "trusting $_FILES['file']['type'] or original filename allowing remote code execution",
      ]
    whenToUse: "Escape every HTML output with `htmlspecialchars($val, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')` (or auto-escaping Twig/Blade templates), verify uploaded file MIME types server-side with `finfo`, enforce size/extension allowlists, and store uploads under random names outside the public webroot."
    stopRule: "Never execute or `include` user-uploaded paths or pass `$_GET` parameters into `include`/`require` (prevents LFI/RCE)."
  - patternName: "Strict Comparisons (=== / in_array strict) & Exhaustive match Expressions"
    classification: PHP Idiom
    problemSignals:
      [
        "loose PHP == comparison matching 0 == 'admin' or numeric hash strings",
        "in_array without third strict true argument matching wrong types",
        "switch statement missing break causing accidental fallthrough",
      ]
    whenToUse: "Always compare with `===` / `!==`, pass `strict: true` to `in_array($needle, $haystack, true)` and `array_search`, and prefer PHP 8 `match ($status)` expressions (strict comparison, no fallthrough, throws `UnhandledMatchError` if exhaustive cases miss)."
    stopRule: "Never rely on PHP loose `==` truthiness tables for security or business-state comparisons."
  - patternName: "JSON_THROW_ON_ERROR, Typed Domain Exceptions & Production PSR-3 Structured Logging"
    classification: PHP Idiom
    problemSignals:
      [
        "json_decode returning null silently on malformed JSON without JSON_THROW_ON_ERROR",
        "display_errors On leaking stack traces and DB credentials in production PHP",
        "suppressing errors with @ operator hiding failures",
      ]
    whenToUse: "Always pass `JSON_THROW_ON_ERROR` to `json_decode` / `json_encode`, ban the `@` error-suppression operator, disable `display_errors` in production (`log_errors = On`), and log structured context via PSR-3 (`Monolog`)."
    stopRule: "Never catch `\\Throwable` silently and return `false`/`null` without logging or rethrowing a domain exception."
  - patternName: "OPcache / FPM Production Hardening & Fast PHPUnit / Pest Behavioral Tests"
    classification: PHP Idiom
    problemSignals:
      [
        "untested PHP scripts verified only by manual browser refreshes",
        "missing static analysis PHPStan or Psalm catching type bugs late",
      ]
    whenToUse: "Run PHPStan or Psalm at high strictness plus PHPCS/Pint in CI, write fast behavioral PHPUnit or Pest tests using constructor-injected fakes, and enable OPcache in production PHP-FPM."
    stopRule: "Avoid coupling unit tests to global `$_POST` or live MySQL instances when pure domain services accept typed DTOs and repository interfaces."
---

# PHP 8.3+ Best Practices

Grounded in the complete PHP curriculum (syntax, superglobals, forms, file uploads, OOP, PDO/MySQL) and modern PHP 8.3+ / PSR-12 standards. Modern PHP is **strictly typed, Composer-autoloaded, PDO-parameterized, and security-hardened**.

## 1. `declare(strict_types=1)`, Readonly DTOs & Backed Enums

```php
<?php
declare(strict_types=1);

enum OrderStatus: string {
    case Pending = 'pending';
    case Paid = 'paid';
}

readonly class CreateOrderInput {
    public function __construct(
        public string $customerId,
        public int $amountCents,
    ) {}
}
```

## 2. Composer PSR-4 & DI Over Superglobals

- Autoload classes via Composer PSR-4 and inject dependencies through constructor property promotion. Never read `$_GET`/`$_POST`/`$_SERVER` inside domain services.

## 3. Real PDO Prepared Statements & Transactions

```php
$pdo = new PDO($dsn, $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

$stmt = $pdo->prepare('SELECT id, total_cents FROM orders WHERE customer_id = :cid');
$stmt->execute(['cid' => $customerId]);
```

## 4. Passwords, Sessions & CSRF

- Use `password_hash($pw, PASSWORD_DEFAULT)` + `password_verify(...)` (never `md5`/`sha1`), regenerate session IDs on login (`session_regenerate_id(true)`), and compare CSRF tokens with `hash_equals(...)`.

## 5. Output Escaping & Safe File Uploads

- Escape HTML via `htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')` or auto-escaping Twig/Blade.
- Inspect uploaded MIME types via `finfo`, allowlist extensions, and save under random filenames outside the public webroot.

## 6. Strict `===`, `in_array(..., true)` & `match`

- Always use `===`, pass `true` as the 3rd argument to `in_array`, and prefer `match ($status) { ... }` over fallthrough-prone `switch`.

## 7. `JSON_THROW_ON_ERROR` & Production Error Hygiene

- Always decode with `json_decode($raw, associative: true, flags: JSON_THROW_ON_ERROR)`, ban `@` suppression, keep `display_errors = Off` in production, and log via PSR-3.

## 8. Static Analysis (PHPStan/Psalm) & PHPUnit/Pest

- Gate CI with PHPStan/Psalm + PHPUnit/Pest and enable OPcache in production PHP-FPM.
