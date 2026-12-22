import type { ScanIssueSeverity } from "./code-scan.js";

export interface OwaspLineRule {
  readonly ruleId: string;
  readonly severity: ScanIssueSeverity;
  readonly owaspCategory: string;
  readonly pattern: RegExp;
  readonly message: string;
  readonly hint: string;
  readonly shouldMatchCodeOnly: boolean;
}

export const HARDCODED_SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\b(?:sk-(?:live|proj)-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
];

export const CORS_WILDCARD_PATTERN =
  /(?:Access-Control-Allow-Origin["']?\s*[:=,]\s*["']\*["']|\borigin\s*:\s*["']\*["'])/i;

export const CORS_CREDENTIALS_PATTERN =
  /(?:Access-Control-Allow-Credentials["']?\s*[:=,]\s*["']?true["']?|\bcredentials\s*:\s*true\b)/i;

export const OWASP_LINE_RULES: readonly OwaspLineRule[] = [
  {
    ruleId: "owasp-a01-open-redirect",
    severity: "high",
    owaspCategory: "A01:2025-Broken Access Control",
    pattern:
      /(?:\b(?:res|response)\.redirect\s*\([^)\n]*\b(?:req\.(?:query|body|params)|request\.(?:args|GET|POST))\b|\bredirect\s*\(\s*request\.(?:args|GET|POST)\b)/,
    message: "Unvalidated redirect using user-controlled request input.",
    hint: "Restrict redirects to relative paths (starting with '/' and not '//') or an explicit allowlist of trusted hostnames.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a01-path-traversal-sink",
    severity: "high",
    owaspCategory: "A01:2025-Broken Access Control",
    pattern:
      /\b(?:readFile|readFileSync|writeFile|writeFileSync|unlink|unlinkSync|createReadStream|sendFile)\s*\([^)\n]*\b(?:req\.(?:query|params|body)|request\.(?:args|GET|POST))\b/,
    message: "Direct filesystem access using raw user request input risks path traversal.",
    hint: "Resolve canonical paths with path.resolve(baseDir, input) and verify path.relative(baseDir, resolved) does not start with '..' before file I/O.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a01-ssrf-sink",
    severity: "high",
    owaspCategory: "A01:2025-Broken Access Control",
    pattern:
      /(?:\b(?:fetch|axios(?:\.(?:get|post|put|delete|request))?|requests\.(?:get|post|request))\s*\(\s*(?:req\.(?:query|body|params)|request\.(?:args|GET|POST))\b|https?:\/\/169\.254\.169\.254\b)/,
    message: "Potential SSRF sink or direct cloud instance metadata endpoint access.",
    hint: "Validate outbound URLs with new URL(), enforce https:, allowlist trusted hostnames, and block loopback, RFC1918 private IPs, and cloud metadata endpoints.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a02-insecure-cookie",
    severity: "high",
    owaspCategory: "A02:2025-Security Misconfiguration",
    pattern:
      /(?:\bhttpOnly\s*:\s*false\b|\bSESSION_COOKIE_HTTPONLY\s*=\s*False\b|\bSESSION_COOKIE_SECURE\s*=\s*False\b)/,
    message: "Insecure cookie configuration exposes session cookies to XSS or network sniffing.",
    hint: "Set httpOnly: true, secure: true, and sameSite: 'lax' (or 'strict') on all session and authentication cookies.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a02-xxe-external-entities",
    severity: "high",
    owaspCategory: "A02:2025-Security Misconfiguration",
    pattern:
      /(?:\bresolve_entities\s*=\s*True\b|\bnoent\s*:\s*true\b|\bLIBXML_NOENT\b|disallow-doctype-decl["']?\s*,\s*false\b)/,
    message: "XML external entity (XXE) or DTD resolution is enabled.",
    hint: "Disable external entities and DTDs (resolve_entities=False, noent: false, disallow-doctype-decl=true) in the XML parser.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a03-remote-script-pipe",
    severity: "critical",
    owaspCategory: "A03:2025-Software Supply Chain Failures",
    pattern: /\b(?:curl|wget)\b[^\n|]{1,200}\|\s*(?:sudo\s+)?(?:sh|bash|zsh)\b/,
    message:
      "Piping an unverified remote script directly into a shell creates supply-chain RCE risk.",
    hint: "Download versioned artifacts, verify SHA-256 checksums or signatures, and install via locked package managers.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a03-unpinned-supply-chain",
    severity: "high",
    owaspCategory: "A03:2025-Software Supply Chain Failures",
    pattern:
      /(?:\buses:\s*[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@(?:main|master|HEAD|latest)\b|"[a-z0-9@/_.-]+"\s*:\s*"(?:latest|http:\/\/[^"]+)")/i,
    message: "Unpinned mutable CI action ref or floating/cleartext dependency version detected.",
    hint: "Pin GitHub Actions to immutable major tags or full commit SHAs and lock npm/package dependencies to exact SemVer ranges over HTTPS.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a04-weak-crypto",
    severity: "high",
    owaspCategory: "A04:2025-Cryptographic Failures",
    pattern:
      /(?:createHash\s*\(\s*["'](?:md5|sha1)["']\s*\)|hashlib\.(?:md5|sha1)\s*\(|MessageDigest\.getInstance\s*\(\s*["'](?:MD5|SHA-1)["']\s*\))/i,
    message: "Weak hash algorithm (MD5/SHA-1) detected.",
    hint: "Replace MD5/SHA-1 with SHA-256+ for digests or Argon2id/scrypt for password hashing.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a04-weak-cipher",
    severity: "high",
    owaspCategory: "A04:2025-Cryptographic Failures",
    pattern:
      /(?:createCipheriv\s*\(\s*["'][^"']*(?:des|rc4|arc4|-ecb)[^"']*["']|Cipher\.getInstance\s*\(\s*["'][^"']*(?:DES|RC4|ECB)[^"']*["'])/i,
    message: "Weak or deprecated symmetric cipher (DES/3DES/RC4/ECB) detected.",
    hint: "Use authenticated encryption (aes-256-gcm or chacha20-poly1305) with a fresh random nonce/IV per message.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a04-insecure-randomness",
    severity: "high",
    owaspCategory: "A04:2025-Cryptographic Failures",
    pattern:
      /\b[A-Za-z0-9_]*(?:token|secret|nonce|salt|otp|sessionId|apiKey|csrf|password)[A-Za-z0-9_]*\s*[:=][^\n;]{0,80}\b(?:Math\.random|random\.(?:random|randint))\s*\(/i,
    message: "Non-cryptographic PRNG used for a security-sensitive identifier or secret.",
    hint: "Use crypto.randomBytes, crypto.randomUUID, crypto.getRandomValues, or Python secrets.token_urlsafe.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a04-insecure-tls",
    severity: "high",
    owaspCategory: "A04:2025-Cryptographic Failures",
    pattern:
      /(?:\brejectUnauthorized\s*:\s*false\b|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']0["']|\bverify\s*=\s*False\b|\bInsecureSkipVerify\s*:\s*true\b)/,
    message: "TLS certificate verification is disabled.",
    hint: "Remove the TLS bypass flag and configure trusted CA certificates instead.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a05-sql-injection",
    severity: "critical",
    owaspCategory: "A05:2025-Injection",
    pattern:
      /(?:`[^`]{0,160}\b(?:SELECT\s+[^`]{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^`]{0,200}\$\{|\bf["'][^"']{0,160}\b(?:SELECT\s+[^"']{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^"']{0,200}\{)/i,
    message: "Potential SQL injection via string interpolation.",
    hint: "Bind user values with parameterized placeholders ($1, ?, :param) instead of string interpolation.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a05-xss-sink",
    severity: "high",
    owaspCategory: "A05:2025-Injection",
    pattern:
      /(?:\bdangerouslySetInnerHTML\b|\bv-html\s*=|\[innerHTML\]\s*=|\.(?:innerHTML|outerHTML)\s*=|\bdocument\.write\s*\()/,
    message: "Unsafe HTML/DOM injection sink detected.",
    hint: "Render plain text via textContent or escaped JSX/template bindings, or sanitize with a vetted HTML sanitizer.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a05-code-injection",
    severity: "critical",
    owaspCategory: "A05:2025-Injection",
    pattern: /(?:(?:^|[^.\w$])eval\s*\(|\bnew\s+Function\s*\(|\bshell\s*[:=]\s*(?:true|True)\b)/,
    message: "Dangerous dynamic code execution or shell-injection sink detected.",
    hint: "Replace dynamic code execution with explicit parser/dispatch logic, and pass argument arrays to execFile without enabling shell mode.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a05-code-injection",
    severity: "critical",
    owaspCategory: "A05:2025-Injection",
    pattern: /(?:^|[^.\w$])exec(?:Sync)?\s*\(\s*`[^`]*\$\{/,
    message: "Interpolated shell command in exec/execSync.",
    hint: "Switch to execFile/execFileSync with a fixed executable name and an explicit string[] arguments array.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a05-incomplete-sanitization",
    severity: "high",
    owaspCategory: "A05:2025-Injection",
    pattern: /\.replace\s*\(\s*\/[^/\n]*<\s*script\b/i,
    message: "Single-pass regex stripping of <script> tags is bypassable.",
    hint: "Escape HTML entities (&, <, >, \", ') or use a dedicated DOM/HTML sanitizer library instead of regex replacement.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a06-insecure-design-control",
    severity: "high",
    owaspCategory: "A06:2025-Insecure Design",
    pattern:
      /(?:@[c]srf_exempt\b|\bcsrf\s*:\s*false\b|\bdest\s*:\s*["'](?:\.\/)?(?:public|static|wwwroot)\b)/,
    message:
      "Security control disabled by design (CSRF bypass or direct upload into web-public folder).",
    hint: "Keep CSRF protection enabled on state-changing routes and store uploaded files outside web-served public roots with randomized object keys.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a07-jwt-none-or-unverified",
    severity: "critical",
    owaspCategory: "A07:2025-Authentication Failures",
    pattern:
      /(?:\balgorithms\s*:\s*\[[^\]\n]*["']none["']|["']?verify_signature["']?\s*:\s*False\b)/i,
    message: "JWT signature verification is bypassed or permits the 'none' algorithm.",
    hint: "Pin explicit strong algorithms (e.g., RS256 or EdDSA) and enforce cryptographic signature verification on every token.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a08-unsafe-deserialization",
    severity: "critical",
    owaspCategory: "A08:2025-Software or Data Integrity Failures",
    pattern: /(?:\bpickle\.loads\s*\(|\bBinaryFormatter\b)/,
    message: "Unsafe binary deserialization sink detected.",
    hint: "Serialize payloads using JSON or Protocol Buffers and validate against an explicit schema.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a08-unsafe-deserialization",
    severity: "high",
    owaspCategory: "A08:2025-Software or Data Integrity Failures",
    pattern: /(?:\byaml\.load\s*\((?![^)\n]*(?:SafeLoader|Loader\s*=))|\bjwt\.decode\s*\()/,
    message: "Unsafe YAML loader or unverified JWT decode detected.",
    hint: "Use yaml.safe_load() for YAML parsing and jwt.verify() with an explicit algorithm and key for JWTs.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a08-prototype-pollution",
    severity: "high",
    owaspCategory: "A08:2025-Software or Data Integrity Failures",
    pattern: /(?:\[\s*["']__proto__["']\s*\]\s*=|\.__proto__\s*=)/,
    message: "Direct __proto__ mutation risks prototype pollution.",
    hint: "Reject '__proto__', 'constructor', and 'prototype' keys on untrusted input or store dynamic maps in Map / Object.create(null).",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a09-sensitive-data-logged",
    severity: "high",
    owaspCategory: "A09:2025-Security Logging and Alerting Failures",
    pattern:
      /\b(?:console|logger)\.(?:log|info|debug|warn|error)\s*\([^)\n]*\b(?:password|passwd|secretKey|privateKey|apiKey|accessToken|refreshToken|cvv)\b/,
    message: "Sensitive credential or secret variable appears to be written to application logs.",
    hint: "Redact secrets and credentials before logging; emit correlation IDs and safe structured metadata instead.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a10-mishandled-exception",
    severity: "high",
    owaspCategory: "A10:2025-Mishandling of Exceptional Conditions",
    pattern:
      /(?:\bcatch\s*(?:\([^)]*\))?\s*\{\s*return\s+true\s*;?\s*\}|\b(?:res|response)\.(?:json|send)\s*\([^)\n]*\b(?:err|error)\.stack\b|\bsendJsonResponse\s*\([^)\n]*\b(?:err|error)\.stack\b)/,
    message: "Fail-open catch block or raw stack trace exposure in external response.",
    hint: "Fail closed (return false or explicit error outcome) in catch blocks, and never send raw error.stack to external clients.",
    shouldMatchCodeOnly: true,
  },
];
