import type {
  CodeScanFinding,
  LexicalToken,
  ScanIssueCategory,
  ScanIssueSeverity,
} from "../model/code-scan.js";
import type { ChangeViolation } from "../model/change-verification.js";
import { changeVerificationService } from "./change-verification-service.js";
import { codeLexerService } from "./code-lexer-service.js";
import { codeMetricsService } from "./code-metrics-service.js";

interface FunctionScope {
  readonly name: string;
  readonly startLine: number;
  readonly braceDepth: number;
  cognitiveScore: number;
  returnCount: number;
}

const MAX_COGNITIVE_COMPLEXITY = 15;
const MAX_RETURN_STATEMENTS = 6;
const BRACE_LANGUAGE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|go|rs|java|kt|cs|php)$/i;
const SELF_COMPARISON_OPS: ReadonlySet<string> = new Set(["===", "!==", "==", "!="]);
const IGNORED_CHANGE_RULES: ReadonlySet<string> = new Set([
  "secret-file",
  "hardcoded-secret",
  "dangerous-code-execution",
]);
const STRUCTURAL_KEYWORDS: ReadonlySet<string> = new Set([
  "if",
  "for",
  "while",
  "do",
  "switch",
  "catch",
]);
const TERMINATOR_KEYWORDS: ReadonlySet<string> = new Set(["return", "throw"]);
const POST_TERMINATOR_ALLOWED: ReadonlySet<string> = new Set([
  "}",
  "case",
  "default",
  "catch",
  "finally",
  "else",
  "function",
]);
const RESERVED_COMPARISON_WORDS: ReadonlySet<string> = new Set([
  "true",
  "false",
  "null",
  "undefined",
  "NaN",
  "this",
]);

const detectSelfComparisons = (
  filePath: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  for (let idx = 1; idx + 1 < tokens.length; idx += 1) {
    const op = tokens[idx];
    const left = tokens[idx - 1];
    const right = tokens[idx + 1];
    if (op === undefined || left === undefined || right === undefined) {
      continue;
    }
    const isMemberAccess = tokens[idx - 2]?.value === "." || tokens[idx + 2]?.value === ".";
    if (
      op.kind === "op" &&
      SELF_COMPARISON_OPS.has(op.value) &&
      left.kind === "word" &&
      right.kind === "word" &&
      left.value === right.value &&
      !RESERVED_COMPARISON_WORDS.has(left.value) &&
      !isMemberAccess
    ) {
      findings.push({
        ruleId: "sonar-self-comparison",
        category: "bug",
        severity: "high",
        filePath,
        lineNumber: op.line,
        message: `Identical operand self-comparison '${left.value} ${op.value} ${right.value}' is always constant.`,
      });
    }
  }
};

const detectEmptyCatchBlocks = (
  filePath: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token?.kind !== "word" || token.value !== "catch") {
      continue;
    }
    let braceIndex = idx + 1;
    if (tokens[braceIndex]?.value === "(") {
      const closeParen = codeLexerService.findMatchingDelim(tokens, braceIndex, "(", ")");
      if (closeParen === -1) {
        continue;
      }
      braceIndex = closeParen + 1;
    }
    if (tokens[braceIndex]?.value === "{" && tokens[braceIndex + 1]?.value === "}") {
      findings.push({
        ruleId: "sonar-empty-catch",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber: token.line,
        message:
          "Empty catch block silently swallows exceptions; handle, rethrow, or return an explicit outcome.",
      });
    }
  }
};

const detectDuplicateBranchConditions = (
  filePath: string,
  rawSource: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  let idx = 0;
  while (idx < tokens.length) {
    const isStartIf =
      tokens[idx]?.kind === "word" &&
      tokens[idx]?.value === "if" &&
      tokens[idx - 1]?.value !== "else";
    if (!isStartIf || tokens[idx + 1]?.value !== "(") {
      idx += 1;
      continue;
    }
    const seenConditions = new Set<string>();
    let cursor = idx;
    while (
      cursor < tokens.length &&
      tokens[cursor]?.value === "if" &&
      tokens[cursor + 1]?.value === "("
    ) {
      const openTok = tokens[cursor + 1];
      const closeParen = codeLexerService.findMatchingDelim(tokens, cursor + 1, "(", ")");
      const closeTok = closeParen !== -1 ? tokens[closeParen] : undefined;
      if (openTok === undefined || closeTok === undefined) {
        break;
      }
      const condText = rawSource
        .slice(openTok.offset + 1, closeTok.offset)
        .replace(/\s+/g, " ")
        .trim();
      if (seenConditions.has(condText)) {
        findings.push({
          ruleId: "sonar-duplicate-branch-condition",
          category: "bug",
          severity: "medium",
          filePath,
          lineNumber: tokens[cursor]?.line ?? 1,
          message: `Duplicate condition '(${condText})' in if/else-if chain is dead code.`,
        });
      } else {
        seenConditions.add(condText);
      }
      if (tokens[closeParen + 1]?.value !== "{") {
        break;
      }
      const bodyEnd = codeLexerService.findMatchingDelim(tokens, closeParen + 1, "{", "}");
      if (bodyEnd === -1) {
        break;
      }
      if (tokens[bodyEnd + 1]?.value === "else" && tokens[bodyEnd + 2]?.value === "if") {
        cursor = bodyEnd + 2;
      } else {
        idx = bodyEnd;
        break;
      }
    }
    idx += 1;
  }
};

const findStatementEndSemi = (tokens: readonly LexicalToken[], startIndex: number): number => {
  let parenDepth = 0;
  let braceDepth = 0;
  for (let scan = startIndex; scan < tokens.length; scan += 1) {
    const val = tokens[scan]?.value ?? "";
    if (val === "(" || val === "[") {
      parenDepth += 1;
    } else if (val === ")" || val === "]") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (val === "{") {
      braceDepth += 1;
    } else if (val === "}") {
      if (braceDepth === 0) {
        return -1;
      }
      braceDepth -= 1;
    } else if (val === ";" && parenDepth === 0 && braceDepth === 0) {
      return scan;
    }
  }
  return -1;
};

const detectUnreachableCode = (
  filePath: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    const prevValue = tokens[idx - 1]?.value;
    const isBlockTerminator =
      token?.kind === "word" &&
      TERMINATOR_KEYWORDS.has(token.value) &&
      (prevValue === "{" || prevValue === ";" || prevValue === ":");
    if (!isBlockTerminator) {
      continue;
    }
    const semiIndex = findStatementEndSemi(tokens, idx + 1);
    const nextToken = semiIndex !== -1 ? tokens[semiIndex + 1] : undefined;
    if (nextToken !== undefined && !POST_TERMINATOR_ALLOWED.has(nextToken.value)) {
      findings.push({
        ruleId: "sonar-unreachable-code",
        category: "bug",
        severity: "high",
        filePath,
        lineNumber: nextToken.line,
        message: `Unreachable statement after '${token.value}'; remove dead code.`,
      });
    }
  }
};

const detectNestedTernaries = (
  filePath: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  let ternaryCount = 0;
  let firstLine = 0;
  let hasReported = false;
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token === undefined) {
      continue;
    }
    if (token.value === ";" || token.value === "{" || token.value === "}") {
      ternaryCount = 0;
      firstLine = 0;
      hasReported = false;
      continue;
    }
    const nextVal = tokens[idx + 1]?.value;
    const isTernaryQuestion =
      token.kind === "punct" &&
      token.value === "?" &&
      nextVal !== ":" &&
      nextVal !== ")" &&
      nextVal !== ",";
    if (!isTernaryQuestion) {
      continue;
    }
    ternaryCount += 1;
    if (firstLine === 0) {
      firstLine = token.line;
    }
    if (ternaryCount >= 2 && !hasReported) {
      hasReported = true;
      findings.push({
        ruleId: "sonar-nested-ternary",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber: firstLine,
        message:
          "Nested ternary expression reduces readability; extract into an explicit helper or if/else.",
      });
    }
  }
};

const detectFunctionStartName = (
  tokens: readonly LexicalToken[],
  lbraceIndex: number,
): string | null => {
  if (tokens[lbraceIndex - 1]?.value === "=>") {
    for (let back = lbraceIndex - 2; back >= Math.max(0, lbraceIndex - 24); back -= 1) {
      if (tokens[back]?.value === "=" && tokens[back - 1]?.kind === "word") {
        return tokens[back - 1]?.value ?? "anonymous";
      }
    }
    return "arrow";
  }
  for (let back = lbraceIndex - 1; back >= Math.max(0, lbraceIndex - 16); back -= 1) {
    const val = tokens[back]?.value;
    if (val === "{" || val === ";" || val === "}") {
      break;
    }
    if (val === "function" && tokens[back + 1]?.kind === "word") {
      return tokens[back + 1]?.value ?? "anonymous";
    }
    if (
      (val === "public" || val === "private" || val === "protected") &&
      tokens[lbraceIndex - 1]?.value === ")"
    ) {
      return tokens[back + 1]?.value ?? "method";
    }
  }
  return null;
};

const finalizeFunctionScope = (
  filePath: string,
  scope: FunctionScope,
  findings: CodeScanFinding[],
): void => {
  if (scope.cognitiveScore > MAX_COGNITIVE_COMPLEXITY) {
    findings.push({
      ruleId: "sonar-cognitive-complexity",
      category: "code-smell",
      severity: "medium",
      filePath,
      lineNumber: scope.startLine,
      message: `Function '${scope.name}' has Sonar Cognitive Complexity ${scope.cognitiveScore} (max ${MAX_COGNITIVE_COMPLEXITY}); flatten nesting or extract helpers.`,
    });
  }
  if (scope.returnCount > MAX_RETURN_STATEMENTS) {
    findings.push({
      ruleId: "sonar-excessive-returns",
      category: "code-smell",
      severity: "low",
      filePath,
      lineNumber: scope.startLine,
      message: `Function '${scope.name}' has ${scope.returnCount} return statements (max ${MAX_RETURN_STATEMENTS}).`,
    });
  }
};

const scoreTokenInScope = (
  active: FunctionScope,
  token: LexicalToken,
  prevValue: string | undefined,
  nesting: number,
  lastBoolOp: string,
): string => {
  if (token.kind === "word" && token.value === "return") {
    active.returnCount += 1;
    return lastBoolOp;
  }
  if (token.kind === "word" && token.value === "else") {
    active.cognitiveScore += 1;
    return lastBoolOp;
  }
  if (
    token.kind === "word" &&
    STRUCTURAL_KEYWORDS.has(token.value) &&
    !(token.value === "if" && prevValue === "else")
  ) {
    active.cognitiveScore += 1 + nesting;
    return lastBoolOp;
  }
  if (token.kind === "op" && (token.value === "&&" || token.value === "||")) {
    if (lastBoolOp !== token.value) {
      active.cognitiveScore += 1;
      return token.value;
    }
    return lastBoolOp;
  }
  return token.value === ";" ? "" : lastBoolOp;
};

const detectCognitiveComplexityAndReturns = (
  filePath: string,
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  const scopes: FunctionScope[] = [];
  let braceDepth = 0;
  let lastBoolOp = "";

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token === undefined) {
      continue;
    }
    if (token.value === "{") {
      const fnName = detectFunctionStartName(tokens, idx);
      braceDepth += 1;
      if (fnName !== null) {
        scopes.push({
          name: fnName,
          startLine: token.line,
          braceDepth,
          cognitiveScore: 0,
          returnCount: 0,
        });
      }
      lastBoolOp = "";
      continue;
    }
    if (token.value === "}") {
      const top = scopes[scopes.length - 1];
      if (top !== undefined && top.braceDepth === braceDepth) {
        finalizeFunctionScope(filePath, top, findings);
        scopes.pop();
      }
      braceDepth = Math.max(0, braceDepth - 1);
      lastBoolOp = "";
      continue;
    }
    const active = scopes[scopes.length - 1];
    if (active !== undefined) {
      const nesting = Math.max(0, braceDepth - active.braceDepth);
      lastBoolOp = scoreTokenInScope(active, token, tokens[idx - 1]?.value, nesting, lastBoolOp);
    }
  }
};

const mapChangeViolationToFinding = (violation: ChangeViolation): CodeScanFinding => {
  let category: ScanIssueCategory = "code-smell";
  let severity: ScanIssueSeverity = violation.severity === "error" ? "high" : "medium";
  if (
    violation.ruleId === "hexagonal-boundary-violation" ||
    violation.ruleId === "cli-adapter-import"
  ) {
    category = "architecture";
    severity = "high";
  } else if (violation.ruleId === "conflict-marker") {
    category = "bug";
    severity = "critical";
  }
  return {
    ruleId: violation.ruleId,
    category,
    severity,
    filePath: violation.filePath,
    lineNumber: violation.lineNumber,
    message: violation.detail,
  };
};

class SonarSmellService {
  public analyzeFile(
    filePath: string,
    content: string,
    isTestFile: boolean,
  ): readonly CodeScanFinding[] {
    const findings: CodeScanFinding[] = [];
    for (const violation of changeVerificationService.analyzeChangedFilePath(filePath)) {
      if (!IGNORED_CHANGE_RULES.has(violation.ruleId)) {
        findings.push(mapChangeViolationToFinding(violation));
      }
    }

    const lines = content.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      for (const violation of changeVerificationService.analyzeAddedCodeLine(
        filePath,
        idx + 1,
        lines[idx] ?? "",
      )) {
        if (!IGNORED_CHANGE_RULES.has(violation.ruleId)) {
          findings.push(mapChangeViolationToFinding(violation));
        }
      }
    }

    for (const metricViolation of codeMetricsService.analyzeCodeFileMetrics(filePath, content)) {
      findings.push(mapChangeViolationToFinding(metricViolation));
    }

    if (!BRACE_LANGUAGE_PATTERN.test(filePath)) {
      return findings;
    }

    const masked = codeLexerService.maskCodeSource(content);
    const tokens = codeLexerService.tokenize(masked);
    detectSelfComparisons(filePath, tokens, findings);
    detectDuplicateBranchConditions(filePath, content, tokens, findings);
    detectUnreachableCode(filePath, tokens, findings);
    detectEmptyCatchBlocks(filePath, tokens, findings);
    detectNestedTernaries(filePath, tokens, findings);
    if (!isTestFile) {
      detectCognitiveComplexityAndReturns(filePath, tokens, findings);
      const maskedLines = masked.split(/\r?\n/);
      for (let idx = 0; idx < maskedLines.length; idx += 1) {
        if (/\bdebugger\b|\bconsole\.log\s*\(/.test(maskedLines[idx] ?? "")) {
          findings.push({
            ruleId: "sonar-debug-statement",
            category: "code-smell",
            severity: "low",
            filePath,
            lineNumber: idx + 1,
            message: "Debug statement (console.log / debugger) left in production source.",
          });
        }
      }
    }

    return findings;
  }
}

export const sonarSmellService = new SonarSmellService();
