import type { ChangeViolation } from "../model/change-verification.js";

const MAX_PRODUCTION_FILE_LINES = 650;
const MAX_FUNCTION_PARAMETERS = 5;
const MAX_CONTROL_FLOW_NESTING = 4;

const CODE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;
const BRACE_CODE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|go|rs|java)$/i;
const TEST_FILE_PATH_PATTERN = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[A-Za-z0-9]+$/i;

const REGEX_PRECEDER_CHARS = "(,=:[!&|?{;~+-*%^<>";
const REGEX_PRECEDER_WORDS: ReadonlySet<string> = new Set([
  "return",
  "case",
  "throw",
  "typeof",
  "void",
  "delete",
  "in",
  "of",
]);

const IGNORED_RECEIVER_PARAMS: ReadonlySet<string> = new Set([
  "self",
  "cls",
  "&self",
  "&mut self",
  "mut self",
]);

const DIRECT_CONTROL_KEYWORDS: ReadonlySet<string> = new Set(["do", "try", "loop"]);
const CONDITION_CONTROL_KEYWORDS: ReadonlySet<string> = new Set([
  "if",
  "for",
  "while",
  "switch",
  "match",
]);
const SCOPE_DECL_KEYWORDS: ReadonlySet<string> = new Set(["function", "func", "fn"]);

type DeclarationMatcherKind = "keyword" | "method" | "arrow" | "python";

interface DeclarationMatcher {
  readonly kind: DeclarationMatcherKind;
  readonly pattern: RegExp;
}

const DECLARATION_MATCHERS: readonly DeclarationMatcher[] = [
  {
    kind: "keyword",
    pattern: /\b(?:function|func|fn)\s+([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(/g,
  },
  {
    kind: "keyword",
    pattern: /\bfunc\s*\([^)]*\)\s*([A-Za-z_][\w]*)\s*\(/g,
  },
  {
    kind: "python",
    pattern: /\bdef\s+([A-Za-z_][\w]*)\s*\(/g,
  },
  {
    kind: "method",
    pattern:
      /\b(?:public|private|protected|override)\s+(?:(?:static|async|override|readonly)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(/g,
  },
  {
    kind: "arrow",
    pattern: /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:<[^>()]*>)?\s*\(/g,
  },
];

type TokenKind = "word" | "lparen" | "rparen" | "lbrace" | "rbrace" | "arrow" | "semi" | "other";

interface SourceToken {
  readonly kind: TokenKind;
  readonly value: string;
  readonly line: number;
}

interface BraceFrame {
  readonly kind: "control" | "scope" | "other";
  readonly savedDepth: number;
}

const consumeLineComment = (source: string, startIndex: number, output: string[]): number => {
  let cursor = startIndex;
  while (cursor < source.length && source[cursor] !== "\n") {
    output.push(" ");
    cursor += 1;
  }
  return cursor;
};

const consumeBlockComment = (source: string, startIndex: number, output: string[]): number => {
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

const consumeQuotedLiteral = (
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

const consumeRegexLiteral = (source: string, startIndex: number, output: string[]): number => {
  output.push(" ");
  let cursor = startIndex + 1;
  let isInCharClass = false;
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
      isInCharClass = true;
    } else if (ch === "]") {
      isInCharClass = false;
    } else if (ch === "/" && !isInCharClass) {
      output.push(" ");
      return cursor + 1;
    }
    output.push(" ");
    cursor += 1;
  }
  return cursor;
};

const canStartRegexLiteral = (source: string, slashIndex: number): boolean => {
  let cursor = slashIndex - 1;
  while (cursor >= 0 && (source[cursor] === " " || source[cursor] === "\t")) {
    cursor -= 1;
  }
  if (cursor < 0 || source[cursor] === "\n") {
    return true;
  }
  const prevChar = source[cursor] ?? "";
  if (REGEX_PRECEDER_CHARS.includes(prevChar)) {
    return true;
  }
  if (!/[A-Za-z0-9_$]/.test(prevChar)) {
    return false;
  }
  let wordStart = cursor;
  while (wordStart > 0 && /[A-Za-z0-9_$]/.test(source[wordStart - 1] ?? "")) {
    wordStart -= 1;
  }
  return REGEX_PRECEDER_WORDS.has(source.slice(wordStart, cursor + 1));
};

const maskStringsAndComments = (source: string, isPython: boolean): string => {
  const output: string[] = [];
  let cursor = 0;

  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    const next = source[cursor + 1] ?? "";

    if (isPython && ch === "#") {
      cursor = consumeLineComment(source, cursor, output);
    } else if (!isPython && ch === "/" && next === "/") {
      cursor = consumeLineComment(source, cursor, output);
    } else if (!isPython && ch === "/" && next === "*") {
      cursor = consumeBlockComment(source, cursor, output);
    } else if (ch === "'" || ch === '"' || (!isPython && ch === "`")) {
      cursor = consumeQuotedLiteral(source, cursor, ch, output);
    } else if (!isPython && ch === "/" && canStartRegexLiteral(source, cursor)) {
      cursor = consumeRegexLiteral(source, cursor, output);
    } else {
      output.push(ch);
      cursor += 1;
    }
  }

  return output.join("");
};

const countLineNumberAt = (source: string, charIndex: number): number => {
  let line = 1;
  for (let index = 0; index < charIndex && index < source.length; index += 1) {
    if (source[index] === "\n") {
      line += 1;
    }
  }
  return line;
};

const findMatchingCloseParen = (source: string, openParenIndex: number): number => {
  let parenDepth = 0;
  for (let index = openParenIndex; index < source.length; index += 1) {
    const ch = source[index];
    if (ch === "(") {
      parenDepth += 1;
    } else if (ch === ")") {
      parenDepth -= 1;
      if (parenDepth === 0) {
        return index;
      }
    }
  }
  return -1;
};

const isDeclarationBodyStart = (
  source: string,
  closeParenIndex: number,
  kind: DeclarationMatcherKind,
): boolean => {
  const suffix = source.slice(closeParenIndex + 1, closeParenIndex + 240);
  const arrowIndex = suffix.indexOf("=>");
  const braceIndex = suffix.indexOf("{");
  const semiIndex = suffix.indexOf(";");
  const colonIndex = suffix.indexOf(":");

  if (kind === "arrow") {
    return arrowIndex !== -1 && (semiIndex === -1 || arrowIndex < semiIndex);
  }
  if (kind === "python") {
    return colonIndex !== -1 && (semiIndex === -1 || colonIndex < semiIndex);
  }
  return braceIndex !== -1 && (semiIndex === -1 || braceIndex < semiIndex);
};

const countDeclaredParameters = (rawParamList: string): number => {
  const trimmed = rawParamList.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  const segments: string[] = [];
  let current = "";
  let nesting = 0;

  for (let index = 0; index < trimmed.length; index += 1) {
    const ch = trimmed[index] ?? "";
    if (ch === "(" || ch === "[" || ch === "{" || ch === "<") {
      nesting += 1;
      current += ch;
    } else if (ch === ")" || ch === "]" || ch === "}" || ch === ">") {
      nesting = Math.max(0, nesting - 1);
      current += ch;
    } else if (ch === "," && nesting === 0) {
      segments.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  if (current.trim().length > 0) {
    segments.push(current.trim());
  }

  return segments.filter(
    (segment) => segment.length > 0 && !IGNORED_RECEIVER_PARAMS.has(segment.replace(/\s+/g, " ")),
  ).length;
};

const scanExcessiveParameterCounts = (
  filePath: string,
  sanitized: string,
): readonly ChangeViolation[] => {
  const violations: ChangeViolation[] = [];
  const reportedLines = new Set<number>();

  for (const matcher of DECLARATION_MATCHERS) {
    matcher.pattern.lastIndex = 0;
    let match: RegExpExecArray | null = matcher.pattern.exec(sanitized);
    while (match !== null) {
      const fnName = match[1] ?? "anonymous";
      const openParenIndex = match.index + match[0].length - 1;
      const closeParenIndex = findMatchingCloseParen(sanitized, openParenIndex);
      if (
        closeParenIndex !== -1 &&
        isDeclarationBodyStart(sanitized, closeParenIndex, matcher.kind)
      ) {
        const paramCount = countDeclaredParameters(
          sanitized.slice(openParenIndex + 1, closeParenIndex),
        );
        const lineNumber = countLineNumberAt(sanitized, match.index);
        if (paramCount > MAX_FUNCTION_PARAMETERS && !reportedLines.has(lineNumber)) {
          reportedLines.add(lineNumber);
          violations.push({
            ruleId: "excessive-parameter-count",
            severity: "warning",
            filePath,
            lineNumber,
            detail: `Function '${fnName}' declares ${paramCount} parameters (max ${MAX_FUNCTION_PARAMETERS}); group related inputs into a typed Parameter Object.`,
          });
        }
      }
      match = matcher.pattern.exec(sanitized);
    }
  }

  return violations;
};

const tokenizeSource = (sanitized: string): readonly SourceToken[] => {
  const tokens: SourceToken[] = [];
  let line = 1;
  let cursor = 0;

  while (cursor < sanitized.length) {
    const ch = sanitized[cursor] ?? "";
    if (ch === "\n") {
      line += 1;
      cursor += 1;
    } else if (ch === " " || ch === "\t" || ch === "\r") {
      cursor += 1;
    } else if (ch === "=" && sanitized[cursor + 1] === ">") {
      tokens.push({ kind: "arrow", value: "=>", line });
      cursor += 2;
    } else if (/[A-Za-z_$]/.test(ch)) {
      let end = cursor + 1;
      while (end < sanitized.length && /[A-Za-z0-9_$]/.test(sanitized[end] ?? "")) {
        end += 1;
      }
      tokens.push({ kind: "word", value: sanitized.slice(cursor, end), line });
      cursor = end;
    } else {
      const kind: TokenKind =
        ch === "("
          ? "lparen"
          : ch === ")"
            ? "rparen"
            : ch === "{"
              ? "lbrace"
              : ch === "}"
                ? "rbrace"
                : ch === ";"
                  ? "semi"
                  : "other";
      tokens.push({ kind, value: ch, line });
      cursor += 1;
    }
  }

  return tokens;
};

const findMatchingTokenParen = (tokens: readonly SourceToken[], openIndex: number): number => {
  let depth = 0;
  for (let index = openIndex; index < tokens.length; index += 1) {
    const kind = tokens[index]?.kind;
    if (kind === "lparen") {
      depth += 1;
    } else if (kind === "rparen") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
};

const findHeaderBraceIndex = (tokens: readonly SourceToken[], startIndex: number): number => {
  const nextToken = tokens[startIndex];
  if (nextToken === undefined) {
    return -1;
  }

  const parenStartIndex =
    nextToken.kind === "lparen"
      ? startIndex
      : nextToken.kind === "word" &&
          nextToken.value === "await" &&
          tokens[startIndex + 1]?.kind === "lparen"
        ? startIndex + 1
        : -1;

  if (parenStartIndex !== -1) {
    const closeIndex = findMatchingTokenParen(tokens, parenStartIndex);
    if (closeIndex !== -1 && tokens[closeIndex + 1]?.kind === "lbrace") {
      return closeIndex + 1;
    }
    return -1;
  }

  const headerLine = nextToken.line;
  let lastBraceOnHeaderLine = -1;
  for (let index = startIndex; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined || token.line > headerLine || token.kind === "semi") {
      break;
    }
    if (token.kind === "lbrace") {
      lastBraceOnHeaderLine = index;
    }
  }
  return lastBraceOnHeaderLine;
};

const classifyBlockBraces = (
  tokens: readonly SourceToken[],
): { readonly controlBraces: ReadonlySet<number>; readonly scopeBraces: ReadonlySet<number> } => {
  const controlBraces = new Set<number>();
  const scopeBraces = new Set<number>();

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const nextToken = tokens[index + 1];
    if (token === undefined) {
      continue;
    }

    if (token.kind === "arrow" && nextToken?.kind === "lbrace") {
      scopeBraces.add(index + 1);
      continue;
    }

    if (token.kind !== "word") {
      continue;
    }

    if (DIRECT_CONTROL_KEYWORDS.has(token.value) && nextToken?.kind === "lbrace") {
      controlBraces.add(index + 1);
      continue;
    }

    if (CONDITION_CONTROL_KEYWORDS.has(token.value)) {
      const prevToken = tokens[index - 1];
      const isElseIf =
        token.value === "if" && prevToken?.kind === "word" && prevToken.value === "else";
      if (!isElseIf) {
        const braceIndex = findHeaderBraceIndex(tokens, index + 1);
        if (braceIndex !== -1) {
          controlBraces.add(braceIndex);
        }
      }
      continue;
    }

    if (SCOPE_DECL_KEYWORDS.has(token.value)) {
      for (let scan = index + 1; scan < tokens.length; scan += 1) {
        const candidate = tokens[scan];
        if (candidate === undefined || candidate.kind === "semi") {
          break;
        }
        if (candidate.kind === "lbrace") {
          scopeBraces.add(scan);
          break;
        }
      }
    }
  }

  return { controlBraces, scopeBraces };
};

const scanDeepControlFlowNesting = (
  filePath: string,
  sanitized: string,
): readonly ChangeViolation[] => {
  const tokens = tokenizeSource(sanitized);
  const { controlBraces, scopeBraces } = classifyBlockBraces(tokens);
  const stack: BraceFrame[] = [];
  const violations: ChangeViolation[] = [];
  let controlDepth = 0;

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) {
      continue;
    }

    if (token.kind === "lbrace") {
      if (controlBraces.has(index)) {
        stack.push({ kind: "control", savedDepth: controlDepth });
        controlDepth += 1;
        if (controlDepth === MAX_CONTROL_FLOW_NESTING + 1) {
          violations.push({
            ruleId: "deep-nesting-complexity",
            severity: "warning",
            filePath,
            lineNumber: token.line,
            detail: `Control-flow nesting depth reaches ${controlDepth} (max ${MAX_CONTROL_FLOW_NESTING}); flatten with Guard Clauses or extract a focused helper.`,
          });
        }
      } else if (scopeBraces.has(index)) {
        stack.push({ kind: "scope", savedDepth: controlDepth });
        controlDepth = 0;
      } else {
        stack.push({ kind: "other", savedDepth: controlDepth });
      }
    } else if (token.kind === "rbrace") {
      const popped = stack.pop();
      if (popped?.kind === "control") {
        controlDepth = Math.max(0, controlDepth - 1);
      } else if (popped?.kind === "scope") {
        controlDepth = popped.savedDepth;
      }
    }
  }

  return violations;
};

class CodeMetricsService {
  public analyzeCodeFileMetrics(filePath: string, fileContent: string): readonly ChangeViolation[] {
    const normalizedPath = filePath.replace(/\\/g, "/");
    if (!CODE_FILE_PATTERN.test(normalizedPath) || TEST_FILE_PATH_PATTERN.test(normalizedPath)) {
      return [];
    }

    const violations: ChangeViolation[] = [];
    const lineCount = fileContent.split(/\r?\n/).length;
    if (lineCount > MAX_PRODUCTION_FILE_LINES) {
      violations.push({
        ruleId: "excessive-file-length",
        severity: "warning",
        filePath,
        detail: `File length (${lineCount} lines) exceeds ${MAX_PRODUCTION_FILE_LINES}-line modularity threshold; split by responsibility.`,
      });
    }

    const isPython = normalizedPath.endsWith(".py");
    const sanitized = maskStringsAndComments(fileContent, isPython);
    violations.push(...scanExcessiveParameterCounts(filePath, sanitized));

    if (BRACE_CODE_FILE_PATTERN.test(normalizedPath)) {
      violations.push(...scanDeepControlFlowNesting(filePath, sanitized));
    }

    return violations;
  }
}

export const codeMetricsService = new CodeMetricsService();
