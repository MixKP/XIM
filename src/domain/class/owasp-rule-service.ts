import type { CodeScanFinding } from "../model/code-scan.js";
import {
  CORS_CREDENTIALS_PATTERN,
  CORS_WILDCARD_PATTERN,
  HARDCODED_SECRET_PATTERNS,
  OWASP_LINE_RULES,
} from "../model/owasp-rule-catalog.js";
import { gitCommitService } from "./git-commit-service.js";

const REGEX_PRECEDER_CHARS = "(,=:[!&|?{;~+-*%^<>";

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

const HASH_COMMENT_FILE_PATTERN = /(?:\.(?:py|sh|yml|yaml)$|(?:^|\/)Dockerfile(?:\.[^/]+)?$)/i;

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
      ruleId: "owasp-a04-hardcoded-secret",
      category: "security",
      severity: "critical",
      owaspCategory: "A04:2025-Cryptographic Failures",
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
        ruleId: "owasp-a04-secret-file",
        category: "security",
        severity: "critical",
        owaspCategory: "A04:2025-Cryptographic Failures",
        filePath,
        message: `Secret or credential file '${filePath}' must never be stored in source control.`,
        hint: "Remove the file from the repository, add its pattern to .gitignore, and rotate any exposed keys.",
      });
      return findings;
    }

    const isHashCommentFile = HASH_COMMENT_FILE_PATTERN.test(filePath);
    const commentStripped = consumeCommentOnly(content, isHashCommentFile);
    const codeOnly = maskQuotedAndRegex(commentStripped, isHashCommentFile);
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
        owaspCategory: "A01:2025-Broken Access Control",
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
