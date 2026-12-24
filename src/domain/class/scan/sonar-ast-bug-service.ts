import type { CodeScanFinding, LexicalToken } from "../../model/code-scan.js";
import { codeLexerService } from "../foundation/code-lexer-service.js";

interface AstBugScanContext {
  readonly filePath: string;
  readonly lines: readonly string[];
  readonly tokens: readonly LexicalToken[];
  readonly findings: CodeScanFinding[];
}

const SELF_COMPARISON_OPS: ReadonlySet<string> = new Set(["===", "!==", "==", "!="]);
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

const detectSelfComparisons = (ctx: AstBugScanContext): void => {
  for (let idx = 1; idx + 1 < ctx.tokens.length; idx += 1) {
    const op = ctx.tokens[idx];
    const left = ctx.tokens[idx - 1];
    const right = ctx.tokens[idx + 1];
    if (op === undefined || left === undefined || right === undefined) {
      continue;
    }
    const isMemberAccess = ctx.tokens[idx - 2]?.value === "." || ctx.tokens[idx + 2]?.value === ".";
    if (
      op.kind === "op" &&
      SELF_COMPARISON_OPS.has(op.value) &&
      left.kind === "word" &&
      right.kind === "word" &&
      left.value === right.value &&
      !RESERVED_COMPARISON_WORDS.has(left.value) &&
      !isMemberAccess
    ) {
      ctx.findings.push({
        ruleId: "sonar-self-comparison",
        category: "bug",
        severity: "high",
        filePath: ctx.filePath,
        lineNumber: op.line,
        codeSnippet: snippetAtLine(ctx.lines, op.line),
        message: `Identical operand self-comparison '${left.value} ${op.value} ${right.value}' is always constant.`,
        hint: "Compare two distinct variables or properties; if checking NaN, use Number.isNaN(value).",
      });
    }
  }
};

const parseCatchClauseHeader = (
  tokens: readonly LexicalToken[],
  catchIndex: number,
): { readonly braceIndex: number; readonly catchParamName: string | null } | null => {
  let braceIndex = catchIndex + 1;
  let catchParamName: string | null = null;
  if (tokens[braceIndex]?.value === "(") {
    const closeParen = codeLexerService.findMatchingDelim(tokens, braceIndex, "(", ")");
    if (closeParen === -1) {
      return null;
    }
    const paramToken = tokens[braceIndex + 1];
    if (paramToken?.kind === "word" && !paramToken.value.startsWith("_")) {
      catchParamName = paramToken.value;
    }
    braceIndex = closeParen + 1;
  }
  if (tokens[braceIndex]?.value !== "{") {
    return null;
  }
  return { braceIndex, catchParamName };
};

const reportCatchBodySmell = (
  ctx: AstBugScanContext,
  catchLine: number,
  braceIndex: number,
  closeBrace: number,
  catchParamName: string | null,
): void => {
  if (closeBrace === braceIndex + 1) {
    ctx.findings.push({
      ruleId: "sonar-empty-catch",
      category: "code-smell",
      severity: "medium",
      filePath: ctx.filePath,
      lineNumber: catchLine,
      codeSnippet: snippetAtLine(ctx.lines, catchLine),
      message: "Empty catch block silently swallows exceptions.",
      hint: "Return a typed failure outcome with location and hint, or rethrow with context ({ cause: error }).",
    });
    return;
  }
  if (catchParamName === null) {
    return;
  }
  const isParamUsed = ctx.tokens
    .slice(braceIndex + 1, closeBrace)
    .some((item) => item.kind === "word" && item.value === catchParamName);
  if (!isParamUsed) {
    ctx.findings.push({
      ruleId: "sonar-ignored-catch-error",
      category: "code-smell",
      severity: "medium",
      filePath: ctx.filePath,
      lineNumber: catchLine,
      codeSnippet: snippetAtLine(ctx.lines, catchLine),
      message: `Catch block declares '${catchParamName}' but ignores it, hiding failure diagnostics.`,
      hint: `Inspect '${catchParamName}' to report exact failure location and hint, or chain it via '{ cause: ${catchParamName} }'.`,
    });
  }
};

const detectCatchIssues = (ctx: AstBugScanContext): void => {
  for (let idx = 0; idx < ctx.tokens.length; idx += 1) {
    const token = ctx.tokens[idx];
    if (token?.kind !== "word" || token.value !== "catch") {
      continue;
    }
    const header = parseCatchClauseHeader(ctx.tokens, idx);
    if (header === null) {
      continue;
    }
    const closeBrace = codeLexerService.findMatchingDelim(ctx.tokens, header.braceIndex, "{", "}");
    if (closeBrace !== -1) {
      reportCatchBodySmell(ctx, token.line, header.braceIndex, closeBrace, header.catchParamName);
    }
  }
};

const readIfConditionSlice = (
  rawSource: string,
  tokens: readonly LexicalToken[],
  ifIndex: number,
): { readonly condText: string; readonly closeParen: number } | null => {
  const openTok = tokens[ifIndex + 1];
  const closeParen = codeLexerService.findMatchingDelim(tokens, ifIndex + 1, "(", ")");
  const closeTok = closeParen !== -1 ? tokens[closeParen] : undefined;
  if (openTok === undefined || closeTok === undefined) {
    return null;
  }
  const condText = rawSource
    .slice(openTok.offset + 1, closeTok.offset)
    .replace(/\s+/g, " ")
    .trim();
  return { condText, closeParen };
};

const scanIfElseBranchChain = (
  ctx: AstBugScanContext,
  rawSource: string,
  startIndex: number,
): number => {
  const seenConditions = new Set<string>();
  let cursor = startIndex;
  let endIndex = startIndex;

  while (
    cursor < ctx.tokens.length &&
    ctx.tokens[cursor]?.value === "if" &&
    ctx.tokens[cursor + 1]?.value === "("
  ) {
    const condition = readIfConditionSlice(rawSource, ctx.tokens, cursor);
    if (condition === null) {
      break;
    }
    const lineNum = ctx.tokens[cursor]?.line ?? 1;
    if (seenConditions.has(condition.condText)) {
      ctx.findings.push({
        ruleId: "sonar-duplicate-branch-condition",
        category: "bug",
        severity: "medium",
        filePath: ctx.filePath,
        lineNumber: lineNum,
        codeSnippet: snippetAtLine(ctx.lines, lineNum),
        message: `Duplicate condition '(${condition.condText})' in if/else-if chain is dead code.`,
        hint: "Fix the repeated condition expression or remove the unreachable else-if branch.",
      });
    } else {
      seenConditions.add(condition.condText);
    }
    if (ctx.tokens[condition.closeParen + 1]?.value !== "{") {
      break;
    }
    const bodyEnd = codeLexerService.findMatchingDelim(
      ctx.tokens,
      condition.closeParen + 1,
      "{",
      "}",
    );
    if (bodyEnd === -1) {
      break;
    }
    if (ctx.tokens[bodyEnd + 1]?.value === "else" && ctx.tokens[bodyEnd + 2]?.value === "if") {
      cursor = bodyEnd + 2;
    } else {
      endIndex = bodyEnd;
      break;
    }
  }
  return endIndex;
};

const detectDuplicateBranchConditions = (ctx: AstBugScanContext, rawSource: string): void => {
  let idx = 0;
  while (idx < ctx.tokens.length) {
    const isStartIf =
      ctx.tokens[idx]?.kind === "word" &&
      ctx.tokens[idx]?.value === "if" &&
      ctx.tokens[idx - 1]?.value !== "else";
    if (isStartIf && ctx.tokens[idx + 1]?.value === "(") {
      idx = scanIfElseBranchChain(ctx, rawSource, idx);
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

const detectUnreachableCode = (ctx: AstBugScanContext): void => {
  for (let idx = 0; idx < ctx.tokens.length; idx += 1) {
    const token = ctx.tokens[idx];
    const prevValue = ctx.tokens[idx - 1]?.value;
    const isBlockTerminator =
      token?.kind === "word" &&
      TERMINATOR_KEYWORDS.has(token.value) &&
      (prevValue === "{" || prevValue === ";" || prevValue === ":");
    if (!isBlockTerminator) {
      continue;
    }
    const semiIndex = findStatementEndSemi(ctx.tokens, idx + 1);
    const nextToken = semiIndex !== -1 ? ctx.tokens[semiIndex + 1] : undefined;
    if (nextToken !== undefined && !POST_TERMINATOR_ALLOWED.has(nextToken.value)) {
      ctx.findings.push({
        ruleId: "sonar-unreachable-code",
        category: "bug",
        severity: "high",
        filePath: ctx.filePath,
        lineNumber: nextToken.line,
        codeSnippet: snippetAtLine(ctx.lines, nextToken.line),
        message: `Unreachable statement after '${token.value}'.`,
        hint: `Delete the dead statement or move it before '${token.value}' if it was meant to execute.`,
      });
    }
  }
};

const detectNestedTernaries = (ctx: AstBugScanContext): void => {
  let ternaryCount = 0;
  let firstLine = 0;
  let hasReported = false;
  for (let idx = 0; idx < ctx.tokens.length; idx += 1) {
    const token = ctx.tokens[idx];
    if (token === undefined) {
      continue;
    }
    if (token.value === ";" || token.value === "{" || token.value === "}") {
      ternaryCount = 0;
      firstLine = 0;
      hasReported = false;
      continue;
    }
    const nextVal = ctx.tokens[idx + 1]?.value;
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
      ctx.findings.push({
        ruleId: "sonar-nested-ternary",
        category: "code-smell",
        severity: "medium",
        filePath: ctx.filePath,
        lineNumber: firstLine,
        codeSnippet: snippetAtLine(ctx.lines, firstLine),
        message: "Nested ternary expression reduces readability.",
        hint: "Extract the branching logic into a small named helper function or clear if/else statements.",
      });
    }
  }
};

class SonarAstBugService {
  public analyzeTokens(
    filePath: string,
    rawSource: string,
    lines: readonly string[],
    tokens: readonly LexicalToken[],
    findings: CodeScanFinding[],
  ): void {
    const ctx: AstBugScanContext = { filePath, lines, tokens, findings };
    detectSelfComparisons(ctx);
    detectDuplicateBranchConditions(ctx, rawSource);
    detectUnreachableCode(ctx);
    detectCatchIssues(ctx);
    detectNestedTernaries(ctx);
  }
}

export const sonarAstBugService = new SonarAstBugService();
