import type { LexicalToken } from "../../model/code-scan.js";

const REGEX_PRECEDER_CHARS = "(,=:[!&|?{;~+-*%^<>";

const canStartRegex = (source: string, slashIndex: number): boolean => {
  let cursor = slashIndex - 1;
  while (cursor >= 0 && (source[cursor] === " " || source[cursor] === "\t")) {
    cursor -= 1;
  }
  return (
    cursor < 0 || source[cursor] === "\n" || REGEX_PRECEDER_CHARS.includes(source[cursor] ?? "")
  );
};

const blankLineComment = (source: string, start: number, out: string[]): number => {
  let cursor = start;
  while (cursor < source.length && source[cursor] !== "\n") {
    out.push(" ");
    cursor += 1;
  }
  return cursor;
};

const blankBlockComment = (source: string, start: number, out: string[]): number => {
  out.push(" ", " ");
  let cursor = start + 2;
  while (cursor < source.length && !(source[cursor] === "*" && source[cursor + 1] === "/")) {
    out.push(source[cursor] === "\n" ? "\n" : " ");
    cursor += 1;
  }
  if (cursor < source.length) {
    out.push(" ", " ");
    return cursor + 2;
  }
  return cursor;
};

const blankQuoted = (source: string, start: number, quote: string, out: string[]): number => {
  out.push(" ");
  let cursor = start + 1;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    if (ch === "\\" && cursor + 1 < source.length) {
      out.push(" ", source[cursor + 1] === "\n" ? "\n" : " ");
      cursor += 2;
      continue;
    }
    out.push(ch === "\n" ? "\n" : " ");
    cursor += 1;
    if (ch === quote) {
      return cursor;
    }
  }
  return cursor;
};

const blankRegex = (source: string, start: number, out: string[]): number => {
  out.push(" ");
  let cursor = start + 1;
  let isInClass = false;
  while (cursor < source.length) {
    const ch = source[cursor] ?? "";
    if (ch === "\n") {
      out.push("\n");
      return cursor + 1;
    }
    if (ch === "\\" && cursor + 1 < source.length) {
      out.push(" ", " ");
      cursor += 2;
      continue;
    }
    if (ch === "[") {
      isInClass = true;
    } else if (ch === "]") {
      isInClass = false;
    } else if (ch === "/" && !isInClass) {
      out.push(" ");
      return cursor + 1;
    }
    out.push(" ");
    cursor += 1;
  }
  return cursor;
};

const readMultiCharOp = (source: string, cursor: number): string | null => {
  const three = source.slice(cursor, cursor + 3);
  if (three === "===" || three === "!==") {
    return three;
  }
  const two = source.slice(cursor, cursor + 2);
  if (
    two === "==" ||
    two === "!=" ||
    two === "&&" ||
    two === "||" ||
    two === "=>" ||
    two === "?." ||
    two === "??"
  ) {
    return two;
  }
  return null;
};

class CodeLexerService {
  public maskCodeSource(source: string): string {
    const out: string[] = [];
    let cursor = 0;
    while (cursor < source.length) {
      const ch = source[cursor] ?? "";
      const next = source[cursor + 1] ?? "";
      if (ch === "/" && next === "/") {
        cursor = blankLineComment(source, cursor, out);
      } else if (ch === "/" && next === "*") {
        cursor = blankBlockComment(source, cursor, out);
      } else if (ch === "'" || ch === '"' || ch === "`") {
        cursor = blankQuoted(source, cursor, ch, out);
      } else if (ch === "/" && canStartRegex(source, cursor)) {
        cursor = blankRegex(source, cursor, out);
      } else {
        out.push(ch);
        cursor += 1;
      }
    }
    return out.join("");
  }

  public tokenize(masked: string): readonly LexicalToken[] {
    const tokens: LexicalToken[] = [];
    let line = 1;
    let cursor = 0;
    while (cursor < masked.length) {
      const ch = masked[cursor] ?? "";
      if (ch === "\n") {
        line += 1;
        cursor += 1;
      } else if (ch === " " || ch === "\t" || ch === "\r") {
        cursor += 1;
      } else if (/[A-Za-z_$]/.test(ch)) {
        let end = cursor + 1;
        while (end < masked.length && /[A-Za-z0-9_$]/.test(masked[end] ?? "")) {
          end += 1;
        }
        tokens.push({ kind: "word", value: masked.slice(cursor, end), line, offset: cursor });
        cursor = end;
      } else {
        const multiOp = readMultiCharOp(masked, cursor);
        if (multiOp !== null) {
          tokens.push({ kind: "op", value: multiOp, line, offset: cursor });
          cursor += multiOp.length;
        } else {
          tokens.push({ kind: "punct", value: ch, line, offset: cursor });
          cursor += 1;
        }
      }
    }
    return tokens;
  }

  public findMatchingDelim(
    tokens: readonly LexicalToken[],
    openIndex: number,
    openVal: string,
    closeVal: string,
  ): number {
    let depth = 0;
    for (let idx = openIndex; idx < tokens.length; idx += 1) {
      const val = tokens[idx]?.value;
      if (val === openVal) {
        depth += 1;
      } else if (val === closeVal) {
        depth -= 1;
        if (depth === 0) {
          return idx;
        }
      }
    }
    return -1;
  }
}

export const codeLexerService = new CodeLexerService();
