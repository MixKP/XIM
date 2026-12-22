import type { CodeScanFinding, ScanIssueSeverity } from "../model/code-scan.js";
import { gitCommitService } from "./git-commit-service.js";

interface OwaspLineRule {
  readonly ruleId: string;
  readonly severity: ScanIssueSeverity;
  readonly owaspCategory: string;
  readonly pattern: RegExp;
  readonly message: string;
  readonly hint: string;
  readonly shouldMatchCodeOnly: boolean;
}

const REGEX_PRECEDER_CHARS = "(,=:[!&|?{;~+-*%^<>";

const HARDCODED_SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\b(?:sk-(?:live|proj)-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
];

const OWASP_LINE_RULES: readonly OwaspLineRule[] = [
  {
    ruleId: "owasp-a02-weak-crypto",
    severity: "high",
    owaspCategory: "A02:2021-Cryptographic Failures",
    pattern:
      /(?:createHash\s*\(\s*["'](?:md5|sha1)["']\s*\)|hashlib\.(?:md5|sha1)\s*\(|MessageDigest\.getInstance\s*\(\s*["'](?:MD5|SHA-1)["']\s*\))/i,
    message: "Weak hash algorithm (MD5/SHA-1) detected.",
    hint: "Replace MD5/SHA-1 with SHA-256+ for digests or Argon2id/scrypt for password hashing.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a02-insecure-tls",
    severity: "high",
    owaspCategory: "A02:2021-Cryptographic Failures",
    pattern:
      /(?:\brejectUnauthorized\s*:\s*false\b|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']0["']|\bverify\s*=\s*False\b|\bInsecureSkipVerify\s*:\s*true\b)/,
    message: "TLS certificate verification is disabled.",
    hint: "Remove the TLS bypass flag and configure trusted CA certificates instead.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a03-sql-injection",
    severity: "critical",
    owaspCategory: "A03:2021-Injection",
    pattern:
      /(?:`[^`]{0,160}\b(?:SELECT\s+[^`]{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^`]{0,200}\$\{|\bf["'][^"']{0,160}\b(?:SELECT\s+[^"']{1,80}\s+FROM|INSERT\s+INTO|UPDATE\s+[A-Za-z_][\w.]*\s+SET|DELETE\s+FROM)\b[^"']{0,200}\{)/i,
    message: "Potential SQL injection via string interpolation.",
    hint: "Bind user values with parameterized placeholders ($1, ?, :param) instead of string interpolation.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a03-xss-sink",
    severity: "high",
    owaspCategory: "A03:2021-Injection",
    pattern:
      /(?:\bdangerouslySetInnerHTML\b|\bv-html\s*=|\[innerHTML\]\s*=|\.(?:innerHTML|outerHTML)\s*=|\bdocument\.write\s*\()/,
    message: "Unsafe HTML/DOM injection sink detected.",
    hint: "Render plain text via textContent or escaped JSX/template bindings, or sanitize with a vetted HTML sanitizer.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a03-code-injection",
    severity: "critical",
    owaspCategory: "A03:2021-Injection",
    pattern: /(?:(?:^|[^.\w$])eval\s*\(|\bnew\s+Function\s*\(|\bshell\s*[:=]\s*(?:true|True)\b)/,
    message: "Dangerous dynamic code execution or shell-injection sink detected.",
    hint: "Replace eval/new Function with explicit parser/dispatch logic, and pass argument arrays to execFile without enabling shell mode.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a03-code-injection",
    severity: "critical",
    owaspCategory: "A03:2021-Injection",
    pattern: /(?:^|[^.\w$])exec(?:Sync)?\s*\(\s*`[^`]*\$\{/,
    message: "Interpolated shell command in exec/execSync.",
    hint: "Switch to execFile/execFileSync with a fixed executable name and an explicit string[] arguments array.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a03-incomplete-sanitization",
    severity: "high",
    owaspCategory: "A03:2021-Injection",
    pattern: /\.replace\s*\(\s*\/[^/\n]*<\s*script\b/i,
    message: "Single-pass regex stripping of <script> tags is bypassable.",
    hint: "Escape HTML entities (&, <, >, \", ') or use a dedicated DOM/HTML sanitizer library instead of regex replacement.",
    shouldMatchCodeOnly: false,
  },
  {
    ruleId: "owasp-a08-unsafe-deserialization",
    severity: "critical",
    owaspCategory: "A08:2021-Software and Data Integrity Failures",
    pattern: /(?:\bpickle\.loads\s*\(|\bBinaryFormatter\b)/,
    message: "Unsafe binary deserialization sink detected.",
    hint: "Serialize data with JSON or Protocol Buffers and validate payloads against an explicit schema.",
    shouldMatchCodeOnly: true,
  },
  {
    ruleId: "owasp-a08-unsafe-deserialization",
    severity: "high",
    owaspCategory: "A08:2021-Software and Data Integrity Failures",
    pattern: /(?:\byaml\.load\s*\((?![^)\n]*(?:SafeLoader|Loader\s*=))|\bjwt\.decode\s*\()/,
    message: "Unsafe YAML loader or unverified JWT decode detected.",
    hint: "Use yaml.safe_load() for YAML parsing and jwt.verify() with an explicit algorithm and key for JWTs.",
    shouldMatchCodeOnly: true,
  },
];

const CORS_WILDCARD_PATTERN =
  /(?:Access-Control-Allow-Origin["']?\s*[:=,]\s*["']\*["']|\borigin\s*:\s*["']\*["'])/i;
const CORS_CREDENTIALS_PATTERN =
  /(?:Access-Control-Allow-Credentials["']?\s*[:=,]\s*["']?true["']?|\bcredentials\s*:\s*true\b)/i;

const trimSnippet = (rawLine: string): string => {
  const trimmed = rawLine.trim();
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
};

const copyQuotedLiteral = (
  source: string,
  startIndex: number,
  quoteChar: string,
  output: string[],
): number => {
  output.push(quoteChar);
  let cursor = startIndex + 1;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    if (ch === "\\" && cursor + 1 < source.length) {
      output.push(ch, source[cursor + 1] ?? "");
      cursor += 2;
      continue;
    }
    output.push(ch);
    cursor += 1;
    if (ch === quoteChar) {
      return cursor;
    }
  }
  return cursor;
};

const skipLineComment = (source: string, startIndex: number, output: string[]): number => {
  let cursor = startIndex;
  while (cursor < source.length && source[cursor] !== "\n") {
    output.push(" ");
    cursor += 1;
  }
  return cursor;
};

const skipBlockComment = (source: string, startIndex: number, output: string[]): number => {
  output.push(" ", " ");
  let cursor = startIndex + 2;
  while (cursor < source.length) {
    if (source[cursor] === "*" && source[cursor + 1] === "/") {
      output.push(" ", " ");
      return cursor + 2;
    }
    output.push(source[cursor] === "\n" ? "\n" : " ");
    cursor += 1;
  }
  return cursor;
};

const consumeCommentOnly = (source: string, isPython: boolean): string => {
  const output: string[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    const next = source[cursor + 1] ?? "";
    if (ch === "'" || ch === '"' || (!isPython && ch === "`")) {
      cursor = copyQuotedLiteral(source, cursor, ch, output);
    } else if (isPython && ch === "#") {
      cursor = skipLineComment(source, cursor, output);
    } else if (!isPython && ch === "/" && next === "/") {
      cursor = skipLineComment(source, cursor, output);
    } else if (!isPython && ch === "/" && next === "*") {
      cursor = skipBlockComment(source, cursor, output);
    } else {
      output.push(ch);
      cursor += 1;
    }
  }
  return output.join("");
};

const canStartRegex = (source: string, slashIndex: number): boolean => {
  let cursor = slashIndex - 1;
  while (cursor >= 0 && (source[cursor] === " " || source[cursor] === "\t")) {
    cursor -= 1;
  }
  return (
    cursor < 0 || source[cursor] === "\n" || REGEX_PRECEDER_CHARS.includes(source[cursor] ?? "")
  );
};

const blankDelimited = (
  source: string,
  startIndex: number,
  quoteChar: string,
  output: string[],
): number => {
  output.push(" ");
  let cursor = startIndex + 1;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    if (ch === "\\" && cursor + 1 < source.length) {
      output.push(" ", source[cursor + 1] === "\n" ? "\n" : " ");
      cursor += 2;
      continue;
    }
    output.push(ch === "\n" ? "\n" : " ");
    cursor += 1;
    if (ch === quoteChar) {
      return cursor;
    }
  }
  return cursor;
};

const blankRegex = (source: string, startIndex: number, output: string[]): number => {
  output.push(" ");
  let cursor = startIndex + 1;
  let isInClass = false;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    if (ch === "\n") {
      output.push("\n");
      return cursor + 1;
    }
    if (ch === "\\" && cursor + 1 < source.length) {
      output.push(" ", " ");
      cursor += 2;
      continue;
    }
    if (ch === "[") {
      isInClass = true;
    } else if (ch === "]") {
      isInClass = false;
    } else if (ch === "/" && !isInClass) {
      output.push(" ");
      return cursor + 1;
    }
    output.push(" ");
    cursor += 1;
  }
  return cursor;
};

const maskQuotedAndRegex = (commentStripped: string, isPython: boolean): string => {
  const output: string[] = [];
  let cursor = 0;
  while (cursor < commentStripped.length) {
    const ch = commentStripped[cursor] ?? "";
    if (ch === "'" || ch === '"' || (!isPython && ch === "`")) {
      cursor = blankDelimited(commentStripped, cursor, ch, output);
    } else if (!isPython && ch === "/" && canStartRegex(commentStripped, cursor)) {
      cursor = blankRegex(commentStripped, cursor, output);
    } else {
      output.push(ch);
      cursor += 1;
    }
  }
  return output.join("");
};

const scanLineForRules = (
  filePath: string,
  lineNumber: number,
  rawLine: string,
  codeOnlyLine: string,
  findings: CodeScanFinding[],
): void => {
  const snippet = trimSnippet(rawLine);
  if (HARDCODED_SECRET_PATTERNS.some((pattern) => pattern.test(rawLine))) {
    findings.push({
      ruleId: "owasp-a02-hardcoded-secret",
      category: "security",
      severity: "critical",
      owaspCategory: "A02:2021-Cryptographic Failures",
      filePath,
      lineNumber,
      codeSnippet: "[redacted secret literal]",
      message: "Hardcoded credential or private key detected.",
      hint: "Revoke the exposed secret, move it to environment variables or a secret manager, and keep .env out of Git.",
    });
  }

  for (const rule of OWASP_LINE_RULES) {
    const targetLine = rule.shouldMatchCodeOnly ? codeOnlyLine : rawLine;
    if (rule.pattern.test(targetLine)) {
      findings.push({
        ruleId: rule.ruleId,
        category: "security",
        severity: rule.severity,
        owaspCategory: rule.owaspCategory,
        filePath,
        lineNumber,
        codeSnippet: snippet,
        message: rule.message,
        hint: rule.hint,
      });
    }
  }
};

class OwaspRuleService {
  public analyzeFile(filePath: string, content: string): readonly CodeScanFinding[] {
    const findings: CodeScanFinding[] = [];
    const blockedSecrets = gitCommitService.findBlockedSecretFiles([filePath]);
    if (blockedSecrets.length > 0) {
      findings.push({
        ruleId: "owasp-a02-secret-file",
        category: "security",
        severity: "critical",
        owaspCategory: "A02:2021-Cryptographic Failures",
        filePath,
        message: `Secret or credential file '${filePath}' must never be stored in source control.`,
        hint: "Remove the file from the repository, add its pattern to .gitignore, and rotate any exposed keys.",
      });
      return findings;
    }

    const isPython = filePath.endsWith(".py");
    const commentStripped = consumeCommentOnly(content, isPython);
    const codeOnly = maskQuotedAndRegex(commentStripped, isPython);
    const rawLines = commentStripped.split(/\r?\n/);
    const codeOnlyLines = codeOnly.split(/\r?\n/);

    let corsWildcardLine = -1;
    let corsWildcardSnippet = "";
    let hasCorsCredentials = false;

    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const rawLine = rawLines[idx] ?? "";
      const codeOnlyLine = codeOnlyLines[idx] ?? "";
      if (corsWildcardLine === -1 && CORS_WILDCARD_PATTERN.test(rawLine)) {
        corsWildcardLine = idx + 1;
        corsWildcardSnippet = trimSnippet(rawLine);
      }
      if (CORS_CREDENTIALS_PATTERN.test(rawLine)) {
        hasCorsCredentials = true;
      }
      scanLineForRules(filePath, idx + 1, rawLine, codeOnlyLine, findings);
    }

    if (corsWildcardLine !== -1 && hasCorsCredentials) {
      findings.push({
        ruleId: "owasp-a01-permissive-cors",
        category: "security",
        severity: "high",
        owaspCategory: "A01:2021-Broken Access Control",
        filePath,
        lineNumber: corsWildcardLine,
        codeSnippet: corsWildcardSnippet,
        message: "Wildcard CORS origin '*' combined with credentials allows cross-origin theft.",
        hint: "Replace origin '*' with an explicit allowlist of trusted origins when credentials: true is enabled.",
      });
    }

    return findings;
  }
}

export const owaspRuleService = new OwaspRuleService();
