import type { LexicalToken } from "../../../domain/model/code-scan.js";

const PARAM_MODIFIER_WORDS: ReadonlySet<string> = new Set([
  "readonly",
  "public",
  "private",
  "protected",
  "final",
  "mut",
  "ref",
  "out",
  "in",
  "params",
]);

const MAX_DISPLAYED_PARAMS = 2;
const MAX_PARAM_TYPE_LENGTH = 26;
const MAX_RETURN_TYPE_LENGTH = 28;
const MAX_TYPE_TOKEN_SLICE = 12;

interface DelimiterDepth {
  angle: number;
  paren: number;
  bracket: number;
  brace: number;
}

const advanceDepth = (depth: DelimiterDepth, tokenValue: string): void => {
  if (tokenValue === "<") {
    depth.angle += 1;
  } else if (tokenValue === ">" && depth.angle > 0) {
    depth.angle -= 1;
  } else if (tokenValue === "(") {
    depth.paren += 1;
  } else if (tokenValue === ")" && depth.paren > 0) {
    depth.paren -= 1;
  } else if (tokenValue === "[") {
    depth.bracket += 1;
  } else if (tokenValue === "]" && depth.bracket > 0) {
    depth.bracket -= 1;
  } else if (tokenValue === "{") {
    depth.brace += 1;
  } else if (tokenValue === "}" && depth.brace > 0) {
    depth.brace -= 1;
  }
};

const isZeroDepth = (depth: DelimiterDepth): boolean => {
  return depth.angle === 0 && depth.paren === 0 && depth.bracket === 0 && depth.brace === 0;
};

const findTopLevelToken = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
  target: string,
): number => {
  const depth: DelimiterDepth = { angle: 0, paren: 0, bracket: 0, brace: 0 };
  for (let idx = startIndex; idx < endIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (isZeroDepth(depth) && val === target) {
      return idx;
    }
    advanceDepth(depth, val);
  }
  return -1;
};

const hasInlineComplexSyntax = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): boolean => {
  for (let idx = startIndex; idx < endIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (val === "{" || val === "}" || val === "=>" || val === "typeof") {
      return true;
    }
  }
  return false;
};

const joinTypeTokens = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): string => {
  const limit = Math.min(endIndex, startIndex + MAX_TYPE_TOKEN_SLICE);
  const parts: string[] = [];
  for (let idx = startIndex; idx < limit; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (val !== "readonly") {
      parts.push(val);
    }
  }
  return parts
    .join(" ")
    .replace(/\s+([,<>():;\]])/g, "$1")
    .replace(/([(<[])\s+/g, "$1")
    .replace(/\s+\[\]/g, "[]")
    .trim();
};

const formatTypeTokens = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): string => {
  if (endIndex <= startIndex) {
    return "";
  }
  const firstVal = tokens[startIndex]?.value ?? "";
  if (firstVal === "(" || hasInlineComplexSyntax(tokens, startIndex, endIndex)) {
    return "";
  }
  return joinTypeTokens(tokens, startIndex, endIndex);
};

const splitTopLevelCommaRanges = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): readonly (readonly [number, number])[] => {
  const ranges: [number, number][] = [];
  const depth: DelimiterDepth = { angle: 0, paren: 0, bracket: 0, brace: 0 };
  let segStart = startIndex;

  for (let idx = startIndex; idx < endIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (isZeroDepth(depth) && val === ",") {
      if (idx > segStart) {
        ranges.push([segStart, idx]);
      }
      segStart = idx + 1;
      continue;
    }
    advanceDepth(depth, val);
  }
  if (endIndex > segStart) {
    ranges.push([segStart, endIndex]);
  }
  return ranges;
};

const formatSingleBraceParam = (
  tokens: readonly LexicalToken[],
  rawStart: number,
  rawEnd: number,
): string => {
  let start = rawStart;
  while (start < rawEnd && PARAM_MODIFIER_WORDS.has(tokens[start]?.value ?? "")) {
    start += 1;
  }
  if (tokens[start]?.value === "...") {
    start += 1;
  }
  const eqIdx = findTopLevelToken(tokens, start, rawEnd, "=");
  const end = eqIdx !== -1 ? eqIdx : rawEnd;
  if (end <= start) {
    return "";
  }

  const colonIdx = findTopLevelToken(tokens, start, end, ":");
  if (colonIdx !== -1) {
    const rawName = tokens[start]?.value ?? "";
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(rawName)) {
      return "";
    }
    const cleanType = formatTypeTokens(tokens, colonIdx + 1, end);
    return cleanType.length > 0 && cleanType.length <= MAX_PARAM_TYPE_LENGTH
      ? `${rawName}: ${cleanType}`
      : rawName;
  }

  if (end - start >= 2) {
    const lastName = tokens[end - 1]?.value ?? "";
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(lastName)) {
      const cleanType = formatTypeTokens(tokens, start, end - 1);
      if (cleanType.length > 0 && cleanType.length <= MAX_PARAM_TYPE_LENGTH) {
        return `${lastName}: ${cleanType}`;
      }
      return lastName;
    }
  }
  const solo = tokens[start]?.value ?? "";
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(solo) ? solo : "";
};

const findReturnTypeEnd = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  limitIndex: number,
): number => {
  let angleDepth = 0;
  let parenDepth = 0;
  for (let idx = startIndex; idx < limitIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (val === "<") {
      angleDepth += 1;
    } else if (val === ">" && angleDepth > 0) {
      angleDepth -= 1;
    } else if (val === "(") {
      parenDepth += 1;
    } else if (val === ")" && parenDepth > 0) {
      parenDepth -= 1;
    } else if (angleDepth === 0 && parenDepth === 0 && (val === "{" || val === ";")) {
      return idx;
    }
  }
  return limitIndex;
};

interface MethodTokenBounds {
  readonly openParenIdx: number;
  readonly closeParenIdx: number;
  readonly methodEndIdx: number;
}

const formatBraceMethodSignature = (
  visibility: string,
  methodName: string,
  tokens: readonly LexicalToken[],
  bounds: MethodTokenBounds,
): string => {
  const { openParenIdx, closeParenIdx, methodEndIdx } = bounds;
  const paramRanges =
    openParenIdx !== -1 && closeParenIdx > openParenIdx
      ? splitTopLevelCommaRanges(tokens, openParenIdx + 1, closeParenIdx)
      : [];
  const formattedParams = paramRanges
    .slice(0, MAX_DISPLAYED_PARAMS)
    .map(([s, e]) => formatSingleBraceParam(tokens, s, e))
    .filter((entry) => entry.length > 0);
  if (paramRanges.length > MAX_DISPLAYED_PARAMS) {
    formattedParams.push("...");
  }

  let returnType = "";
  if (closeParenIdx !== -1 && tokens[closeParenIdx + 1]?.value === ":") {
    const retStart = closeParenIdx + 2;
    const retEnd = findReturnTypeEnd(tokens, retStart, methodEndIdx);
    const formatted = formatTypeTokens(tokens, retStart, retEnd);
    if (
      formatted.length > 0 &&
      formatted !== "void" &&
      formatted.length <= MAX_RETURN_TYPE_LENGTH
    ) {
      returnType = formatted;
    }
  }

  const returnSuffix = returnType.length > 0 ? `: ${returnType}` : "";
  return `${visibility} ${methodName}(${formattedParams.join(", ")})${returnSuffix}`;
};

const cleanGoTypeName = (rawType: string): string => {
  const trimmed = rawType.trim().replace(/^\*/, "");
  const dotIdx = trimmed.lastIndexOf(".");
  return dotIdx !== -1 ? trimmed.slice(dotIdx + 1) : trimmed;
};

const formatGoMethodSignature = (
  visibility: string,
  methodName: string,
  rawParams: string,
  rawReturn: string,
): string => {
  const parts = rawParams
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const params: string[] = [];
  for (const part of parts.slice(0, MAX_DISPLAYED_PARAMS)) {
    const segments = part.split(/\s+/);
    if (segments.length >= 2) {
      const pName = segments[0] ?? "";
      const pType = cleanGoTypeName(segments.slice(1).join(" "));
      params.push(pType.length > 0 ? `${pName}: ${pType}` : pName);
    } else if (segments[0] !== undefined) {
      params.push(segments[0]);
    }
  }
  if (parts.length > MAX_DISPLAYED_PARAMS) {
    params.push("...");
  }

  const cleanRet = rawReturn.replace(/\{[\s\S]*$/, "").trim();
  const formattedRet =
    cleanRet.length > 0 && cleanRet.length <= MAX_RETURN_TYPE_LENGTH
      ? cleanGoTypeName(cleanRet)
      : "";
  const returnSuffix = formattedRet.length > 0 ? `: ${formattedRet}` : "";
  return `${visibility} ${methodName}(${params.join(", ")})${returnSuffix}`;
};

class UmlSignatureFormatterService {
  public formatTypeTokens(
    tokens: readonly LexicalToken[],
    startIndex: number,
    endIndex: number,
  ): string {
    return formatTypeTokens(tokens, startIndex, endIndex);
  }

  public formatBraceMethodSignature(
    visibility: string,
    methodName: string,
    tokens: readonly LexicalToken[],
    bounds: MethodTokenBounds,
  ): string {
    return formatBraceMethodSignature(visibility, methodName, tokens, bounds);
  }

  public formatGoMethodSignature(
    visibility: string,
    methodName: string,
    rawParams: string,
    rawReturn: string,
  ): string {
    return formatGoMethodSignature(visibility, methodName, rawParams, rawReturn);
  }
}

export const umlSignatureFormatterService = new UmlSignatureFormatterService();
