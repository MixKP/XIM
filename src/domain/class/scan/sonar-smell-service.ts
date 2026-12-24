import type {
  CodeScanFinding,
  LexicalToken,
  ScanIssueCategory,
  ScanIssueSeverity,
} from "../../model/code-scan.js";
import type { ChangeViolation } from "../../model/change-verification.js";
import { changeVerificationService } from "./change-verification-service.js";
import { codeLexerService } from "../foundation/code-lexer-service.js";
import { codeMetricsService } from "./code-metrics-service.js";
import { sonarAstBugService } from "./sonar-ast-bug-service.js";
import { uiAntiSlopService } from "./ui-anti-slop-service.js";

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

const DEFAULT_VIOLATION_HINT =
  "Refactor this violation to meet clean-architecture and static-analysis standards.";

const VIOLATION_HINT_LOOKUP: Readonly<Record<string, string>> = {
  "banned-filename":
    "Rename the module to reflect its specific domain responsibility instead of a junk-drawer name.",
  "conflict-marker":
    "Resolve the Git merge conflict and remove all <<<<<<<, =======, and >>>>>>> markers.",
  "lint-or-type-suppression":
    "Fix the underlying lint or type error instead of disabling the rule.",
  "hexagonal-boundary-violation":
    "Depend on a domain port interface and inject concrete adapters from the composition root.",
  "cli-adapter-import":
    "Depend on a domain port interface and inject concrete adapters from the composition root.",
  "i-prefixed-interface": "Drop the Hungarian 'I' prefix and use a clean domain interface name.",
  "unsafe-any-or-assertion":
    "Use 'unknown' with explicit runtime type guards instead of 'any' or unsafe type casts.",
  "excessive-file-length":
    "Split the file into smaller single-responsibility modules (<= 650 lines each).",
  "excessive-parameter-count":
    "Group related parameters into a typed request or options object (<= 5 params).",
  "deep-nesting-complexity":
    "Invert conditions into early-return guard clauses to keep nesting <= 4 levels.",
};

const snippetAtLine = (lines: readonly string[], lineNumber: number | undefined): string => {
  if (lineNumber === undefined || lineNumber < 1) {
    return "";
  }
  const trimmed = (lines[lineNumber - 1] ?? "").trim();
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
};

const resolveArrowAssignedName = (tokens: readonly LexicalToken[], lbraceIndex: number): string => {
  for (let back = lbraceIndex - 2; back >= Math.max(0, lbraceIndex - 24); back -= 1) {
    if (tokens[back]?.value === "=" && tokens[back - 1]?.kind === "word") {
      return tokens[back - 1]?.value ?? "anonymous";
    }
  }
  return "arrow";
};

const resolveKeywordOrMethodName = (
  tokens: readonly LexicalToken[],
  lbraceIndex: number,
): string | null => {
  for (let back = lbraceIndex - 1; back >= Math.max(0, lbraceIndex - 16); back -= 1) {
    const val = tokens[back]?.value;
    if (val === "{" || val === ";" || val === "}") {
      return null;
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

const detectFunctionStartName = (
  tokens: readonly LexicalToken[],
  lbraceIndex: number,
): string | null => {
  if (tokens[lbraceIndex - 1]?.value === "=>") {
    return resolveArrowAssignedName(tokens, lbraceIndex);
  }
  return resolveKeywordOrMethodName(tokens, lbraceIndex);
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

const pushScopeOnOpeningBrace = (
  tokens: readonly LexicalToken[],
  idx: number,
  braceDepth: number,
  scopes: FunctionScope[],
): number => {
  const fnName = detectFunctionStartName(tokens, idx);
  const nextDepth = braceDepth + 1;
  if (fnName !== null) {
    scopes.push({
      name: fnName,
      startLine: tokens[idx]?.line ?? 1,
      braceDepth: nextDepth,
      cognitiveScore: 0,
      returnCount: 0,
    });
  }
  return nextDepth;
};

const popScopeOnClosingBrace = (
  filePath: string,
  lines: readonly string[],
  braceDepth: number,
  scopes: FunctionScope[],
  findings: CodeScanFinding[],
): number => {
  const top = scopes[scopes.length - 1];
  if (top !== undefined && top.braceDepth === braceDepth) {
    finalizeFunctionScope(filePath, lines, top, findings);
    scopes.pop();
  }
  return Math.max(0, braceDepth - 1);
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
      braceDepth = pushScopeOnOpeningBrace(tokens, idx, braceDepth, scopes);
      lastBoolOp = "";
      continue;
    }
    if (token.value === "}") {
      braceDepth = popScopeOnClosingBrace(filePath, lines, braceDepth, scopes, findings);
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
  return VIOLATION_HINT_LOOKUP[ruleId] ?? DEFAULT_VIOLATION_HINT;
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

    findings.push(...uiAntiSlopService.analyzeFile(filePath, content, isTestFile));

    if (!BRACE_LANGUAGE_PATTERN.test(filePath)) {
      return findings;
    }

    const masked = codeLexerService.maskCodeSource(content);
    const tokens = codeLexerService.tokenize(masked);
    sonarAstBugService.analyzeTokens(filePath, content, lines, tokens, findings);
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
