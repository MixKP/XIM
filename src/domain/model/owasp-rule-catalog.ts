import type { ScanIssueSeverity } from "./code-scan.js";

export type OwaspCategorySlug =
  | "owasp-01-2025"
  | "owasp-02-2025"
  | "owasp-03-2025"
  | "owasp-04-2025"
  | "owasp-05-2025"
  | "owasp-06-2025"
  | "owasp-07-2025"
  | "owasp-08-2025"
  | "owasp-09-2025"
  | "owasp-10-2025";

export interface OwaspCategoryDefinition {
  readonly slug: OwaspCategorySlug;
  readonly rank: number;
  readonly year: number;
  readonly code: string;
  readonly title: string;
  readonly label: string;
}

export interface OwaspRuleMetadata {
  readonly ruleId: string;
  readonly severity: ScanIssueSeverity;
  readonly categorySlug: OwaspCategorySlug;
  readonly owaspCategory: string;
  readonly message: string;
  readonly hint: string;
}

export interface OwaspLineRule extends OwaspRuleMetadata {
  readonly pattern: RegExp;
  readonly shouldMatchCodeOnly: boolean;
}

const createCategory = (
  slug: OwaspCategorySlug,
  rank: number,
  year: number,
  title: string,
): OwaspCategoryDefinition => {
  const code = `A${String(rank).padStart(2, "0")}:${year}`;
  return {
    slug,
    rank,
    year,
    code,
    title,
    label: `${slug} | ${code}-${title}`,
  };
};

export const OWASP_CATEGORIES: Readonly<Record<OwaspCategorySlug, OwaspCategoryDefinition>> = {
  "owasp-01-2025": createCategory("owasp-01-2025", 1, 2025, "Broken Access Control"),
  "owasp-02-2025": createCategory("owasp-02-2025", 2, 2025, "Security Misconfiguration"),
  "owasp-03-2025": createCategory("owasp-03-2025", 3, 2025, "Software Supply Chain Failures"),
  "owasp-04-2025": createCategory("owasp-04-2025", 4, 2025, "Cryptographic Failures"),
  "owasp-05-2025": createCategory("owasp-05-2025", 5, 2025, "Injection"),
  "owasp-06-2025": createCategory("owasp-06-2025", 6, 2025, "Insecure Design"),
  "owasp-07-2025": createCategory("owasp-07-2025", 7, 2025, "Authentication Failures"),
  "owasp-08-2025": createCategory("owasp-08-2025", 8, 2025, "Software or Data Integrity Failures"),
  "owasp-09-2025": createCategory(
    "owasp-09-2025",
    9,
    2025,
    "Security Logging and Alerting Failures",
  ),
  "owasp-10-2025": createCategory(
    "owasp-10-2025",
    10,
    2025,
    "Mishandling of Exceptional Conditions",
  ),
};

const createRuleMetadata = (
  categorySlug: OwaspCategorySlug,
  ruleSuffix: string,
  severity: ScanIssueSeverity,
  message: string,
  hint: string,
): OwaspRuleMetadata => {
  return {
    ruleId: `${categorySlug}-${ruleSuffix}`,
    severity,
    categorySlug,
    owaspCategory: OWASP_CATEGORIES[categorySlug].label,
    message,
    hint,
  };
};

export const OWASP_SECRET_FILE_RULE: OwaspRuleMetadata = createRuleMetadata(
  "owasp-04-2025",
  "secret-file",
  "critical",
  "Secret or credential file must never be stored in source control.",
  "Remove the file from the repository, add its pattern to .gitignore, and rotate any exposed keys.",
);

export const OWASP_HARDCODED_SECRET_RULE: OwaspRuleMetadata = createRuleMetadata(
  "owasp-04-2025",
  "hardcoded-secret",
  "critical",
  "Hardcoded credential or private key detected.",
  "Revoke the exposed secret, move it to environment variables or a secret manager, and keep .env out of Git.",
);

export const OWASP_PERMISSIVE_CORS_RULE: OwaspRuleMetadata = createRuleMetadata(
  "owasp-01-2025",
  "permissive-cors",
  "high",
  "Wildcard CORS origin '*' combined with credentials allows cross-origin theft.",
  "Replace origin '*' with an explicit allowlist of trusted origins when credentials: true is enabled.",
);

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
    ...createRuleMetadata(
      "owasp-01-2025",
      "open-redirect",
      "high",
      "Unvalidated redirect using user-controlled request input.",
      "Restrict redirects to relative paths (starting with '/' and not '//') or an explicit allowlist of trusted hostnames.",
    ),
    pattern:
      /(?:\b(?:res|response)\.redirect\s*\([^)\n]*\b(?:req\.(?:query|body|params)|request\.(?:args|GET|POST))\b|\bredirect\s*\(\s*request\.(?:args|GET|POST)\b)/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-01-2025",
      "path-traversal-sink",
      "high",
      "Direct filesystem access using raw user request input risks path traversal.",
      "Resolve canonical paths with path.resolve(baseDir, input) and verify path.relative(baseDir, resolved) does not start with '..' before file I/O.",
    ),
    pattern:
      /\b(?:readFile|readFileSync|writeFile|writeFileSync|unlink|unlinkSync|createReadStream|sendFile)\s*\([^)\n]*\b(?:req\.(?:query|params|body)|request\.(?:args|GET|POST))\b/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-01-2025",
      "ssrf-sink",
      "high",
      "Potential SSRF sink or direct cloud instance metadata endpoint access.",
      "Validate outbound URLs with new URL(), enforce https:, allowlist trusted hostnames, and block loopback, RFC1918 private IPs, and cloud metadata endpoints.",
    ),
    pattern:
      /(?:\b(?:fetch|axios(?:\.(?:get|post|put|delete|request))?|requests\.(?:get|post|request))\s*\(\s*(?:req\.(?:query|body|params)|request\.(?:args|GET|POST))\b|https?:\/\/169\.254\.169\.254\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-01-2025",
      "wildcard-postmessage",
      "high",
      "Cross-window postMessage uses wildcard '*' targetOrigin (WSTG-CLNT-11).",
      "Pass an explicit trusted target origin (e.g., 'https://app.example.com') to postMessage and verify event.origin in message listeners.",
    ),
    pattern: /\.[p]ostMessage\s*\([^;\n]{1,180},\s*["']\*["']\s*\)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-01-2025",
      "webrtc-turn-exposure",
      "high",
      "WebRTC TURN configuration targets internal/loopback IP space or embeds a static TURN credential (ASVS 5.0 V17).",
      "Block loopback, RFC1918, and metadata peer/relay IPs on TURN servers and issue short-lived HMAC TURN credentials from the backend instead of static client secrets.",
    ),
    pattern:
      /(?:["'][t]urns?:(?:localhost\b|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)|["'][t]urns?:[^"'\n]{1,120}["'][^}\n]{0,140}\b[c]redential\s*:\s*["'][^"'\n]{3,}["'])/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "insecure-cookie",
      "high",
      "Insecure cookie configuration exposes session cookies to XSS or network sniffing.",
      "Set httpOnly: true, secure: true, and sameSite: 'lax' (or 'strict') on all session and authentication cookies.",
    ),
    pattern:
      /(?:\bhttpOnly\s*:\s*false\b|\bSESSION_COOKIE_HTTPONLY\s*=\s*False\b|\bSESSION_COOKIE_SECURE\s*=\s*False\b)/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "xxe-external-entities",
      "high",
      "XML external entity (XXE) or DTD resolution is enabled.",
      "Disable external entities and DTDs (resolve_entities=False, noent: false, disallow-doctype-decl=true) in the XML parser.",
    ),
    pattern:
      /(?:\bresolve_entities\s*=\s*True\b|\bnoent\s*:\s*true\b|\bLIBXML_NOENT\b|disallow-doctype-decl["']?\s*,\s*false\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "container-root-or-privileged",
      "high",
      "Container or Kubernetes manifest runs with root user or privileged escalation enabled.",
      "Run containers with a dedicated non-root USER (e.g., USER node), set privileged: false, and set allowPrivilegeEscalation: false.",
    ),
    pattern:
      /(?:^\s*USER\s+(?:root|0(?::0)?)\s*$|^\s*privileged\s*:\s*true\b|^\s*allowPrivilegeEscalation\s*:\s*true\b)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "ci-excessive-permissions",
      "high",
      "CI workflow grants overly broad write-all token permissions or uses pull_request_target.",
      "Declare minimal top-level permissions (contents: read), scope write tokens per job, and avoid checking out untrusted PR code under pull_request_target.",
    ),
    pattern: /(?:^\s*permissions\s*:\s*write-all\b|^\s*pull_request_target\s*:)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "graphql-introspection-enabled",
      "high",
      "GraphQL introspection or GraphiQL IDE is unconditionally enabled (WSTG-APIT-01).",
      "Disable GraphQL schema introspection and interactive GraphiQL consoles in production environments.",
    ),
    pattern: /\b(?:[i]ntrospection|[g]raphiql)\s*:\s*(?:true|True)\b/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "csp-unsafe-script",
      "high",
      "Content-Security-Policy permits 'unsafe-inline' or 'unsafe-eval' script execution (OWASP CSP Cheat Sheet).",
      "Replace 'unsafe-inline' and 'unsafe-eval' in script-src/default-src with per-request cryptographic nonces or SHA-256/SHA-384 script hashes.",
    ),
    pattern: /(?:[s]cript-src|[d]efault-src)\b[^;\n"]{0,160}'unsafe-(?:inline|eval)'/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-02-2025",
      "docker-socket-or-host-namespace",
      "critical",
      "Container manifest mounts the Docker daemon socket or shares host network/PID/IPC namespaces (OWASP Docker/K8s Cheat Sheet).",
      "Never mount the host Docker daemon socket into workloads and keep hostNetwork, hostPID, and hostIPC disabled to preserve container isolation.",
    ),
    pattern: /(?:\/var\/run\/[d]ocker\.sock\b|^\s*host(?:Network|PID|IPC)\s*:\s*true\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-03-2025",
      "remote-script-pipe",
      "critical",
      "Piping an unverified remote script directly into a shell creates supply-chain RCE risk.",
      "Download versioned artifacts, verify SHA-256 checksums or signatures, and install via locked package managers.",
    ),
    pattern: /\b(?:curl|wget)\b[^\n|]{1,200}\|\s*(?:sudo\s+)?(?:sh|bash|zsh)\b/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-03-2025",
      "unpinned-supply-chain",
      "high",
      "Unpinned mutable CI action ref or floating/cleartext dependency version detected.",
      "Pin GitHub Actions to immutable major tags or full commit SHAs and lock npm/package dependencies to exact SemVer ranges over HTTPS.",
    ),
    pattern:
      /(?:\buses:\s*[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@(?:main|master|HEAD|latest)\b|"[a-z0-9@/_.-]+"\s*:\s*"(?:latest|http:\/\/[^"]+)")/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-03-2025",
      "unpinned-container-image",
      "high",
      "Dockerfile uses a mutable ':latest' base image or unverified remote ADD URL.",
      "Pin base images to explicit version tags or SHA-256 digests (e.g., node:22-alpine) and download remote artifacts with checksum verification instead of ADD URL.",
    ),
    pattern:
      /(?:^\s*FROM\s+(?:--platform=[^\s]+\s+)?[A-Za-z0-9._/-]+:latest(?:\s|$)|^\s*ADD\s+https?:\/\/)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "weak-crypto",
      "high",
      "Weak hash algorithm (MD5/SHA-1) detected.",
      "Replace MD5/SHA-1 with SHA-256+ for digests or Argon2id/scrypt for password hashing.",
    ),
    pattern:
      /(?:createHash\s*\(\s*["'](?:md5|sha1)["']\s*\)|hashlib\.(?:md5|sha1)\s*\(|MessageDigest\.getInstance\s*\(\s*["'](?:MD5|SHA-1)["']\s*\))/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "weak-cipher",
      "high",
      "Weak or deprecated symmetric cipher (DES/3DES/RC4/ECB) detected.",
      "Use authenticated encryption (aes-256-gcm or chacha20-poly1305) with a fresh random nonce/IV per message.",
    ),
    pattern:
      /(?:createCipheriv\s*\(\s*["'][^"']*(?:des|rc4|arc4|-ecb)[^"']*["']|Cipher\.getInstance\s*\(\s*["'][^"']*(?:DES|RC4|ECB)[^"']*["'])/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "insecure-randomness",
      "high",
      "Non-cryptographic PRNG used for a security-sensitive identifier or secret.",
      "Use crypto.randomBytes, crypto.randomUUID, crypto.getRandomValues, or Python secrets.token_urlsafe.",
    ),
    pattern:
      /\b[A-Za-z0-9_]*(?:token|secret|nonce|salt|otp|sessionId|apiKey|csrf|password)[A-Za-z0-9_]*\s*[:=][^\n;]{0,80}\b(?:Math\.random|random\.(?:random|randint))\s*\(/i,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "insecure-tls",
      "high",
      "TLS certificate verification is disabled.",
      "Remove the TLS bypass flag and configure trusted CA certificates instead.",
    ),
    pattern:
      /(?:\brejectUnauthorized\s*:\s*false\b|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']0["']|\bverify\s*=\s*False\b|\bInsecureSkipVerify\s*:\s*true\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "cleartext-websocket",
      "high",
      "Unencrypted 'ws://' WebSocket connection to a remote host risks traffic interception (WSTG-CLNT-10 / WSTG-CRYP-03).",
      "Upgrade remote WebSocket connections to TLS-encrypted 'wss://' and validate Origin headers during the WebSocket handshake.",
    ),
    pattern: /\bnew\s+[W]ebSocket\s*\(\s*["'`]ws:\/\/(?!(?:localhost|127\.0\.0\.1)\b)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-04-2025",
      "deprecated-tls-version",
      "high",
      "Deprecated SSL/TLS protocol version (SSLv3, TLS 1.0, or TLS 1.1) configured (ASVS 5.0 V12).",
      "Enforce TLS 1.2 or TLS 1.3 minimum (e.g., minVersion: 'TLSv1.2' or 'TLSv1.3') and disable legacy SSL/TLS versions.",
    ),
    pattern:
      /(?:\b(?:[m]inVersion|[m]axVersion|[s]ecureProtocol)\s*:\s*["'](?:SSLv[23]|TLSv1(?:\.1|_1)?(?:_method)?)["']|\b(?:[P]ROTOCOL_(?:SSLv[23]|TLSv1(?:_1)?)|[T]LSVersion\.TLSv1(?:_1)?|tls\.[V]ersion(?:SSL30|TLS1[01]))\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "sql-injection",
      "critical",
      "Potential SQL injection via string interpolation.",
      "Bind user values with parameterized placeholders ($1, ?, :param) instead of string interpolation.",
    ),
    pattern:
      /(?:`[^`]{0,160}\b(?:SELECT\s+[^`]{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^`]{0,200}\$\{|\bf["'][^"']{0,160}\b(?:SELECT\s+[^"']{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^"']{0,200}\{)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "xss-sink",
      "high",
      "Unsafe HTML/DOM injection sink detected.",
      "Render plain text via textContent or escaped JSX/template bindings, or sanitize with a vetted HTML sanitizer.",
    ),
    pattern:
      /(?:\bdangerouslySetInnerHTML\b|\bv-html\s*=|\[innerHTML\]\s*=|\.(?:innerHTML|outerHTML)\s*=|\bdocument\.write\s*\()/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "code-injection",
      "critical",
      "Dangerous dynamic code execution or shell-injection sink detected.",
      "Replace dynamic code execution with explicit parser/dispatch logic, and pass argument arrays to execFile without enabling shell mode.",
    ),
    pattern: /(?:(?:^|[^.\w$])eval\s*\(|\bnew\s+Function\s*\(|\bshell\s*[:=]\s*(?:true|True)\b)/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "code-injection",
      "critical",
      "Interpolated shell command in exec/execSync.",
      "Switch to execFile/execFileSync with a fixed executable name and an explicit string[] arguments array.",
    ),
    pattern: /(?:^|[^.\w$])exec(?:Sync)?\s*\(\s*`[^`]*\$\{/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "incomplete-sanitization",
      "high",
      "Single-pass regex stripping of <script> tags is bypassable.",
      "Escape HTML entities (&, <, >, \", ') or use a dedicated DOM/HTML sanitizer library instead of regex replacement.",
    ),
    pattern: /\.replace\s*\(\s*\/[^/\n]*<\s*script\b/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "ci-expression-injection",
      "critical",
      "Untrusted GitHub event expression interpolated directly in CI workflow risks command injection.",
      "Pass untrusted github.event fields via an intermediate 'env:' variable and quote the shell variable inside run commands.",
    ),
    pattern:
      /\$\{\{\s*github\.(?:head_ref|event\.(?:issue\.(?:title|body)|pull_request\.(?:title|body|head\.(?:ref|label))|comment\.body|review\.body|discussion\.(?:title|body)|head_commit\.message))\s*\}\}/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-05-2025",
      "nosql-where-injection",
      "critical",
      "MongoDB '$where' operator executes server-side JavaScript and risks NoSQL code injection (OWASP Injection Cheat Sheet).",
      "Replace '$where' JavaScript predicates with typed standard query operators ($eq, $in, $gt) and validate input types so objects cannot be injected.",
    ),
    pattern: /(?:["']\$[w]here["']|\b\$[w]here)\s*:/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-06-2025",
      "insecure-design-control",
      "high",
      "Security control disabled by design (CSRF bypass or direct upload into web-public folder).",
      "Keep CSRF protection enabled on state-changing routes and store uploaded files outside web-served public roots with randomized object keys.",
    ),
    pattern:
      /(?:@[c]srf_exempt\b|\bcsrf\s*:\s*false\b|\bdest\s*:\s*["'](?:\.\/)?(?:public|static|wwwroot)\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-07-2025",
      "jwt-none-or-unverified",
      "critical",
      "JWT signature verification is bypassed or permits the 'none' algorithm.",
      "Pin explicit strong algorithms (e.g., RS256 or EdDSA) and enforce cryptographic signature verification on every token.",
    ),
    pattern:
      /(?:\balgorithms\s*:\s*\[[^\]\n]*["']none["']|["']?verify_signature["']?\s*:\s*False\b)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-07-2025",
      "browser-storage-secret",
      "high",
      "Storing authentication tokens or secrets in browser localStorage/sessionStorage exposes them to XSS theft (WSTG-CLNT-12).",
      "Store session tokens in HttpOnly, Secure, SameSite cookies instead of Web Storage.",
    ),
    pattern:
      /\b(?:local|session)Storage\.[s]etItem\s*\(\s*["'][A-Za-z0-9_.-]*(?:token|jwt|secret|password|api[_-]?key)[A-Za-z0-9_.-]*["']/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-07-2025",
      "oauth-implicit-grant",
      "high",
      "Deprecated OAuth 2.0 Implicit Grant exposes access tokens in URL fragments (OWASP OAuth2 Cheat Sheet).",
      "Switch to OAuth 2.0 / 2.1 Authorization Code flow with PKCE (authorization code + S256 code challenge).",
    ),
    pattern:
      /(?:[r]esponse_type\s*=\s*token(?:&|["'\s]|$)|\b[r]esponse_?[t]ype\s*:\s*["']token["'])/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-07-2025",
      "jwt-expiration-ignored",
      "high",
      "Self-contained token validation disables expiration, issuer, or audience claim checks (ASVS 5.0 V9).",
      "Enforce strict exp, nbf, iss, and aud claim verification on every JWT or self-contained token.",
    ),
    pattern:
      /(?:\b[i]gnore(?:Expiration|NotBefore)\s*:\s*true\b|["']?[v]erify_(?:exp|aud|iss)["']?\s*:\s*False\b)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-08-2025",
      "unsafe-deserialization",
      "critical",
      "Unsafe binary deserialization sink detected.",
      "Serialize payloads using JSON or Protocol Buffers and validate against an explicit schema.",
    ),
    pattern: /(?:\bpickle\.loads\s*\(|\bBinaryFormatter\b)/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-08-2025",
      "unsafe-deserialization",
      "high",
      "Unsafe YAML loader or unverified JWT decode detected.",
      "Use yaml.safe_load() for YAML parsing and jwt.verify() with an explicit algorithm and key for JWTs.",
    ),
    pattern: /(?:\byaml\.load\s*\((?![^)\n]*(?:SafeLoader|Loader\s*=))|\bjwt\.decode\s*\()/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-08-2025",
      "prototype-pollution",
      "high",
      "Direct __proto__ mutation risks prototype pollution.",
      "Reject '__proto__', 'constructor', and 'prototype' keys on untrusted input or store dynamic maps in Map / Object.create(null).",
    ),
    pattern: /(?:\[\s*["']__proto__["']\s*\]\s*=|\.__proto__\s*=)/,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-08-2025",
      "missing-subresource-integrity",
      "high",
      "External third-party script loaded over HTTP(S) without Subresource Integrity verification (ASVS 5.0 V3).",
      "Add integrity='sha384-...' and crossorigin='anonymous' attributes to external CDN script tags or self-host the bundle.",
    ),
    pattern:
      /<[s]cript\b(?![^>\n]{0,240}\bintegrity\s*=)[^>\n]{0,240}\bsrc\s*=\s*["']https?:\/\/(?!(?:localhost|127\.0\.0\.1)\b)/i,
    shouldMatchCodeOnly: false,
  },
  {
    ...createRuleMetadata(
      "owasp-09-2025",
      "sensitive-data-logged",
      "high",
      "Sensitive credential or secret variable appears to be written to application logs.",
      "Redact secrets and credentials before logging; emit correlation IDs and safe structured metadata instead.",
    ),
    pattern:
      /\b(?:console|logger)\.(?:log|info|debug|warn|error)\s*\([^)\n]*\b(?:password|passwd|secretKey|privateKey|apiKey|accessToken|refreshToken|cvv)\b/,
    shouldMatchCodeOnly: true,
  },
  {
    ...createRuleMetadata(
      "owasp-10-2025",
      "mishandled-exception",
      "high",
      "Fail-open catch block or raw stack trace exposure in external response.",
      "Fail closed (return false or explicit error outcome) in catch blocks, and never send raw error.stack to external clients.",
    ),
    pattern:
      /(?:\bcatch\s*(?:\([^)]*\))?\s*\{\s*return\s+true\s*;?\s*\}|\b(?:res|response)\.(?:json|send)\s*\([^)\n]*\b(?:err|error)\.stack\b|\bsendJsonResponse\s*\([^)\n]*\b(?:err|error)\.stack\b)/,
    shouldMatchCodeOnly: true,
  },
];
