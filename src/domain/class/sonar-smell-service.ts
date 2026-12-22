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

const snippetAtLine = (lines: readonly string[], lineNumber: number | undefined): string => {
  if (lineNumber === undefined || lineNumber < 1) {
    return "";
  }
  const trimmed = (lines[lineNumber - 1] ?? "").trim();
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
};

const detectSelfComparisons = (
  filePath: string,
  lines: readonly string[],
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
        codeSnippet: snippetAtLine(lines, op.line),
        message: `Identical operand self-comparison '${left.value} ${op.value} ${right.value}' is always constant.`,
        hint: "Compare two distinct variables or properties; if checking NaN, use Number.isNaN(value).",
      });
    }
  }
};

const detectCatchIssues = (
  filePath: string,
  lines: readonly string[],
  tokens: readonly LexicalToken[],
  findings: CodeScanFinding[],
): void => {
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token?.kind !== "word" || token.value !== "catch") {
      continue;
    }
    let braceIndex = idx + 1;
    let catchParamName: string | null = null;
    if (tokens[braceIndex]?.value === "(") {
      const closeParen = codeLexerService.findMatchingDelim(tokens, braceIndex, "(", ")");
      if (closeParen === -1) {
        continue;
      }
      const paramToken = tokens[braceIndex + 1];
      if (paramToken?.kind === "word" && !paramToken.value.startsWith("_")) {
        catchParamName = paramToken.value;
      }
      braceIndex = closeParen + 1;
    }
    if (tokens[braceIndex]?.value !== "{") {
      continue;
    }
    const closeBrace = codeLexerService.findMatchingDelim(tokens, braceIndex, "{", "}");
    if (closeBrace === -1) {
      continue;
    }
    if (closeBrace === braceIndex + 1) {
      findings.push({
        ruleId: "sonar-empty-catch",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber: token.line,
        codeSnippet: snippetAtLine(lines, token.line),
        message: "Empty catch block silently swallows exceptions.",
        hint: "Return a typed failure outcome with location and hint, or rethrow with context ({ cause: error }).",
      });
      continue;
    }
    if (catchParamName !== null) {
      const isParamUsed = tokens
        .slice(braceIndex + 1, closeBrace)
        .some((item) => item.kind === "word" && item.value === catchParamName);
      if (!isParamUsed) {
        findings.push({
          ruleId: "sonar-ignored-catch-error",
          category: "code-smell",
          severity: "medium",
          filePath,
          lineNumber: token.line,
          codeSnippet: snippetAtLine(lines, token.line),
          message: `Catch block declares '${catchParamName}' but ignores it, hiding failure diagnostics.`,
          hint: `Inspect '${catchParamName}' to report exact failure location and hint, or chain it via '{ cause: ${catchParamName} }'.`,
        });
      }
    }
  }
};

const detectDuplicateBranchConditions = (
  filePath: string,
  rawSource: string,
  lines: readonly string[],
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
      const lineNum = tokens[cursor]?.line ?? 1;
      if (seenConditions.has(condText)) {
        findings.push({
          ruleId: "sonar-duplicate-branch-condition",
          category: "bug",
          severity: "medium",
          filePath,
          lineNumber: lineNum,
          codeSnippet: snippetAtLine(lines, lineNum),
          message: `Duplicate condition '(${condText})' in if/else-if chain is dead code.`,
          hint: "Fix the repeated condition expression or remove the unreachable else-if branch.",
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
  lines: readonly string[],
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
        codeSnippet: snippetAtLine(lines, nextToken.line),
        message: `Unreachable statement after '${token.value}'.`,
        hint: `Delete the dead statement or move it before '${token.value}' if it was meant to execute.`,
      });
    }
  }
};

const detectNestedTernaries = (
  filePath: string,
  lines: readonly string[],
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
        codeSnippet: snippetAtLine(lines, firstLine),
        message: "Nested ternary expression reduces readability.",
        hint: "Extract the branching logic into a small named helper function or clear if/else statements.",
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
  lines: readonly string[],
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
      codeSnippet: snippetAtLine(lines, scope.startLine),
      message: `Function '${scope.name}' has Sonar Cognitive Complexity ${scope.cognitiveScore} (max ${MAX_COGNITIVE_COMPLEXITY}).`,
      hint: "Flatten nested branches with early guard clauses and extract cohesive helper functions.",
    });
  }
  if (scope.returnCount > MAX_RETURN_STATEMENTS) {
    findings.push({
      ruleId: "sonar-excessive-returns",
      category: "code-smell",
      severity: "low",
      filePath,
      lineNumber: scope.startLine,
      codeSnippet: snippetAtLine(lines, scope.startLine),
      message: `Function '${scope.name}' has ${scope.returnCount} return statements (max ${MAX_RETURN_STATEMENTS}).`,
      hint: "Consolidate exit paths using a lookup map or focused sub-functions.",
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
  lines: readonly string[],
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
        finalizeFunctionScope(filePath, lines, top, findings);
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

const resolveViolationHint = (ruleId: string): string => {
  switch (ruleId) {
    case "banned-filename":
      return "Rename the module to reflect its specific domain responsibility instead of a junk-drawer name.";
    case "conflict-marker":
      return "Resolve the Git merge conflict and remove all <<<<<<<, =======, and >>>>>>> markers.";
    case "lint-or-type-suppression":
      return "Fix the underlying lint or type error instead of disabling the rule.";
    case "hexagonal-boundary-violation":
    case "cli-adapter-import":
      return "Depend on a domain port interface and inject concrete adapters from the composition root.";
    case "i-prefixed-interface":
      return "Drop the Hungarian 'I' prefix and use a clean domain interface name.";
    case "unsafe-any-or-assertion":
      return "Use 'unknown' with explicit runtime type guards instead of 'any' or unsafe type casts.";
    case "excessive-file-length":
      return "Split the file into smaller single-responsibility modules (<= 650 lines each).";
    case "excessive-parameter-count":
      return "Group related parameters into a typed request or options object (<= 5 params).";
    case "deep-nesting-complexity":
      return "Invert conditions into early-return guard clauses to keep nesting <= 4 levels.";
    default:
      return "Refactor this violation to meet clean-architecture and static-analysis standards.";
  }
};

const mapChangeViolationToFinding = (
  violation: ChangeViolation,
  lines: readonly string[],
): CodeScanFinding => {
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
  const snippet = snippetAtLine(lines, violation.lineNumber);
  return {
    ruleId: violation.ruleId,
    category,
    severity,
    filePath: violation.filePath,
    lineNumber: violation.lineNumber,
    codeSnippet: snippet.length > 0 ? snippet : undefined,
    message: violation.detail,
    hint: resolveViolationHint(violation.ruleId),
  };
};

class SonarSmellService {
  public analyzeFile(
    filePath: string,
    content: string,
    isTestFile: boolean,
  ): readonly CodeScanFinding[] {
    const findings: CodeScanFinding[] = [];
    const lines = content.split(/\r?\n/);

    for (const violation of changeVerificationService.analyzeChangedFilePath(filePath)) {
      if (!IGNORED_CHANGE_RULES.has(violation.ruleId)) {
        findings.push(mapChangeViolationToFinding(violation, lines));
      }
    }

    for (let idx = 0; idx < lines.length; idx += 1) {
      for (const violation of changeVerificationService.analyzeAddedCodeLine(
        filePath,
        idx + 1,
        lines[idx] ?? "",
      )) {
        if (!IGNORED_CHANGE_RULES.has(violation.ruleId)) {
          findings.push(mapChangeViolationToFinding(violation, lines));
        }
      }
    }

    for (const metricViolation of codeMetricsService.analyzeCodeFileMetrics(filePath, content)) {
      findings.push(mapChangeViolationToFinding(metricViolation, lines));
    }

    if (!BRACE_LANGUAGE_PATTERN.test(filePath)) {
      return findings;
    }

    const masked = codeLexerService.maskCodeSource(content);
    const tokens = codeLexerService.tokenize(masked);
    detectSelfComparisons(filePath, lines, tokens, findings);
    detectDuplicateBranchConditions(filePath, content, lines, tokens, findings);
    detectUnreachableCode(filePath, lines, tokens, findings);
    detectCatchIssues(filePath, lines, tokens, findings);
    detectNestedTernaries(filePath, lines, tokens, findings);
    if (!isTestFile) {
      detectCognitiveComplexityAndReturns(filePath, lines, tokens, findings);
      const maskedLines = masked.split(/\r?\n/);
      for (let idx = 0; idx < maskedLines.length; idx += 1) {
        if (/\bdebugger\b|\bconsole\.log\s*\(/.test(maskedLines[idx] ?? "")) {
          findings.push({
            ruleId: "sonar-debug-statement",
            category: "code-smell",
            severity: "low",
            filePath,
            lineNumber: idx + 1,
            codeSnippet: snippetAtLine(lines, idx + 1),
            message: "Debug statement (console.log / debugger) left in production source.",
            hint: "Remove the debug statement or replace it with a structured application logger.",
          });
        }
      }
    }

    return findings;
  }
}

export const sonarSmellService = new SonarSmellService();
