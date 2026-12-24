import type { CodeScanFinding } from "../../model/code-scan.js";

const MARKUP_FILE_PATTERN = /\.(?:tsx|jsx|vue|html|htm)$/i;
const STYLE_OR_MARKUP_FILE_PATTERN = /\.(?:css|scss|tsx|jsx|vue|html|htm)$/i;
const COMPONENT_OR_STYLE_FILE_PATTERN = /\.(?:css|scss|tsx|jsx|vue)$/i;
const TOKEN_DEFINITION_FILE_PATTERN =
  /(?:^|\/|[-_.])(?:tokens?|themes?|palettes?|variables)\.[a-z]+$/i;
const OUTLINE_REMOVAL_PATTERN = /\boutline\s*:\s*(?:["'])?(?:none|0)(?:["'])?(?:\s*[;},]|$)/i;
const IMPORTANT_OVERRIDE_PATTERN = /!\s*important\b/i;
const HEX_COLOR_PATTERN = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/;
const CLICK_HANDLER_PATTERN = /\b(?:onClick|onclick|@click)\s*=/;
const ACCESSIBLE_ROLE_OR_TAB_PATTERN = /\b(?:role|tabIndex|tabindex)\s*=/;
const ALT_ATTR_PATTERN = /\balt\s*=/i;
const EXEMPT_MEDIA_BLOCK_PATTERN = /@media\s*\(\s*prefers-reduced-motion|@media\s+print\b/i;

const snippetAtLine = (lines: readonly string[], lineNumber: number): string => {
  const trimmed = (lines[lineNumber - 1] ?? "").trim();
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
};

const extractTagSegment = (
  line: string,
  startIdx: number,
): { readonly tagBody: string; readonly endIdx: number } => {
  const closeIdx = line.indexOf(">", startIdx + 1);
  if (closeIdx === -1) {
    return { tagBody: line.slice(startIdx), endIdx: line.length };
  }
  return { tagBody: line.slice(startIdx, closeIdx + 1), endIdx: closeIdx + 1 };
};

const inspectMarkupLine = (
  filePath: string,
  lines: readonly string[],
  lineNumber: number,
  findings: CodeScanFinding[],
): void => {
  const line = lines[lineNumber - 1] ?? "";
  let cursor = line.indexOf("<");
  while (cursor !== -1) {
    const { tagBody, endIdx } = extractTagSegment(line, cursor);
    const lowerTag = tagBody.toLowerCase();
    const isImgTag = lowerTag.startsWith("<img ") || lowerTag.startsWith("<img\t");
    if (isImgTag && !ALT_ATTR_PATTERN.test(tagBody)) {
      findings.push({
        ruleId: "ui-missing-img-alt",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber,
        codeSnippet: snippetAtLine(lines, lineNumber),
        message: "<img> element is missing an explicit 'alt' attribute (WCAG 1.1.1).",
        hint: 'Add a descriptive alt="..." text for informative images or alt="" for purely decorative images.',
      });
    }
    const isNonInteractiveTag =
      lowerTag.startsWith("<div ") ||
      lowerTag.startsWith("<span ") ||
      lowerTag.startsWith("<div\t") ||
      lowerTag.startsWith("<span\t");
    if (
      isNonInteractiveTag &&
      CLICK_HANDLER_PATTERN.test(tagBody) &&
      !ACCESSIBLE_ROLE_OR_TAB_PATTERN.test(tagBody)
    ) {
      findings.push({
        ruleId: "ui-clickable-non-interactive-element",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber,
        codeSnippet: snippetAtLine(lines, lineNumber),
        message:
          "Click handler attached to non-interactive <div>/<span> without role or keyboard tabIndex.",
        hint: 'Use a semantic <button type="button"> or design-system Button primitive so keyboard and screen-reader users can activate it.',
      });
    }
    cursor = line.indexOf("<", endIdx);
  }
};

const updateExemptMediaDepth = (line: string, currentDepth: number): number => {
  const opens = (line.match(/\{/g) ?? []).length;
  const closes = (line.match(/\}/g) ?? []).length;
  if (currentDepth === 0) {
    if (EXEMPT_MEDIA_BLOCK_PATTERN.test(line)) {
      return Math.max(0, opens - closes);
    }
    return 0;
  }
  return Math.max(0, currentDepth + opens - closes);
};

const inspectStyleLine = (
  filePath: string,
  lines: readonly string[],
  lineNumber: number,
  options: {
    readonly hasFocusVisible: boolean;
    readonly isComponentOrStyle: boolean;
    readonly isTokenFile: boolean;
    readonly isInsideExemptMedia: boolean;
  },
  findings: CodeScanFinding[],
): void => {
  const line = lines[lineNumber - 1] ?? "";
  if (!options.hasFocusVisible && OUTLINE_REMOVAL_PATTERN.test(line)) {
    findings.push({
      ruleId: "ui-focus-outline-removed",
      category: "code-smell",
      severity: "medium",
      filePath,
      lineNumber,
      codeSnippet: snippetAtLine(lines, lineNumber),
      message:
        "Focus outline removed ('outline: none' / 'outline: 0') without a :focus-visible ring.",
      hint: "Preserve keyboard focus visibility (WCAG 2.4.7) by styling :focus-visible with a >= 3:1 contrast ring instead of removing outline.",
    });
  }
  if (
    options.isComponentOrStyle &&
    !options.isInsideExemptMedia &&
    IMPORTANT_OVERRIDE_PATTERN.test(line)
  ) {
    findings.push({
      ruleId: "ui-important-style-override",
      category: "code-smell",
      severity: "medium",
      filePath,
      lineNumber,
      codeSnippet: snippetAtLine(lines, lineNumber),
      message: "Avoid '!important' style overrides (UI Styling Standard: no-important-styles).",
      hint: "Resolve CSS specificity cleanly with semantic design tokens, xcss primitives, or CSS cascade layers instead of '!important'.",
    });
  }
  if (options.isComponentOrStyle && !options.isTokenFile && HEX_COLOR_PATTERN.test(line)) {
    findings.push({
      ruleId: "ui-hardcoded-hex-color",
      category: "code-smell",
      severity: "medium",
      filePath,
      lineNumber,
      codeSnippet: snippetAtLine(lines, lineNumber),
      message:
        "Hardcoded hex color literal in UI component/stylesheet bypasses semantic design tokens.",
      hint: "Replace raw hex colors with semantic CSS variables (var(--ds-...)) or token() references; keep raw palette hexes inside dedicated tokens/theme files.",
    });
  }
};

const analyzeUiFile = (
  filePath: string,
  content: string,
  isTestFile: boolean,
): readonly CodeScanFinding[] => {
  if (isTestFile || !STYLE_OR_MARKUP_FILE_PATTERN.test(filePath)) {
    return [];
  }
  const findings: CodeScanFinding[] = [];
  const lines = content.split(/\r?\n/);
  const isMarkupFile = MARKUP_FILE_PATTERN.test(filePath);
  const isComponentOrStyle = COMPONENT_OR_STYLE_FILE_PATTERN.test(filePath);
  const isTokenFile = TOKEN_DEFINITION_FILE_PATTERN.test(filePath);
  const hasFocusVisible = content.includes(":focus-visible");
  let exemptMediaDepth = 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNumber = idx + 1;
    const line = lines[idx] ?? "";
    const isExemptLine = exemptMediaDepth > 0 || EXEMPT_MEDIA_BLOCK_PATTERN.test(line);
    if (isMarkupFile) {
      inspectMarkupLine(filePath, lines, lineNumber, findings);
    }
    inspectStyleLine(
      filePath,
      lines,
      lineNumber,
      {
        hasFocusVisible,
        isComponentOrStyle,
        isTokenFile,
        isInsideExemptMedia: isExemptLine,
      },
      findings,
    );
    exemptMediaDepth = updateExemptMediaDepth(line, exemptMediaDepth);
  }

  return findings;
};

class UiAntiSlopService {
  public analyzeFile(
    filePath: string,
    content: string,
    isTestFile: boolean,
  ): readonly CodeScanFinding[] {
    return analyzeUiFile(filePath, content, isTestFile);
  }
}

export const uiAntiSlopService = new UiAntiSlopService();
