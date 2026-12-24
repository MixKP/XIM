import {
  DEFAULT_MARKDOWN_LINT_CONFIG,
  MARKDOWN_RULE_DEFINITIONS,
  type MarkdownDocumentStructure,
  type MarkdownLintConfig,
  type MarkdownLintIssue,
  type ParsedAtxHeading,
} from "../../model/markdown-lint-config.js";
import { markdownFixService } from "./markdown-fix-service.js";
import { markdownSyntaxService } from "./markdown-syntax-service.js";

const pushIssue = (
  issues: MarkdownLintIssue[],
  lineNumber: number,
  ruleCode: string,
  detail: string | null = null,
): void => {
  const def = MARKDOWN_RULE_DEFINITIONS[ruleCode];
  issues.push({
    lineNumber,
    ruleCode,
    ruleAliases: def?.aliases ?? [],
    description: def?.description ?? ruleCode,
    detail,
  });
};

const recordDuplicateHeading = (
  parsed: ParsedAtxHeading,
  shouldCheckSiblingsOnly: boolean,
  seenGlobal: Set<string>,
  seenByLevel: Map<number, Set<string>>,
): boolean => {
  if (parsed.text.length === 0) {
    return false;
  }
  if (!shouldCheckSiblingsOnly) {
    if (seenGlobal.has(parsed.text)) {
      return true;
    }
    seenGlobal.add(parsed.text);
    return false;
  }
  for (let deeper = parsed.level + 1; deeper <= 6; deeper += 1) {
    seenByLevel.get(deeper)?.clear();
  }
  const levelSet = seenByLevel.get(parsed.level) ?? new Set<string>();
  if (levelSet.has(parsed.text)) {
    return true;
  }
  levelSet.add(parsed.text);
  seenByLevel.set(parsed.level, levelSet);
  return false;
};

const checkHeadingSpacingAndBlanks = (
  doc: MarkdownDocumentStructure,
  idx: number,
  parsed: ParsedAtxHeading,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const lineNumber = idx + 1;
  const md019 = markdownSyntaxService.resolveRuleSetting(config, "MD019");
  const md022 = markdownSyntaxService.resolveRuleSetting(config, "MD022");
  const md023 = markdownSyntaxService.resolveRuleSetting(config, "MD023");

  if (md019.isEnabled && parsed.hasMultipleSpaces) {
    pushIssue(issues, lineNumber, "MD019");
  }
  if (md023.isEnabled && parsed.leadingSpaces > 0) {
    pushIssue(issues, lineNumber, "MD023");
  }
  if (
    md022.isEnabled &&
    idx > doc.bodyStartIndex &&
    !markdownSyntaxService.isBlankLine(doc.lines[idx - 1] ?? "")
  ) {
    pushIssue(issues, lineNumber, "MD022", "Expected: 1; Actual: 0; Above");
  }
  if (
    md022.isEnabled &&
    idx + 1 < doc.lines.length &&
    !markdownSyntaxService.isBlankLine(doc.lines[idx + 1] ?? "")
  ) {
    pushIssue(issues, lineNumber, "MD022", "Expected: 1; Actual: 0; Below");
  }
};

interface HeadingCheckState {
  readonly doc: MarkdownDocumentStructure;
  readonly config: MarkdownLintConfig;
  readonly issues: MarkdownLintIssue[];
  readonly isMd001Enabled: boolean;
  readonly isMd018Enabled: boolean;
  readonly isMd024Enabled: boolean;
  readonly isMd025Enabled: boolean;
  readonly shouldCheckSiblingsOnly: boolean;
  readonly topLevelHeading: number;
  readonly seenGlobal: Set<string>;
  readonly seenByLevel: Map<number, Set<string>>;
  previousLevel: number;
  hasSeenTopLevel: boolean;
}

const evaluateHeadingAtLine = (state: HeadingCheckState, idx: number): void => {
  if (state.doc.isFenceLineFlags[idx]) {
    return;
  }
  const parsed = markdownSyntaxService.parseAtxHeading(state.doc.lines[idx] ?? "");
  if (parsed === null) {
    return;
  }
  const lineNumber = idx + 1;
  if (parsed.kind === "missing-space") {
    if (state.isMd018Enabled) {
      pushIssue(state.issues, lineNumber, "MD018");
    }
    return;
  }
  if (state.isMd001Enabled && state.previousLevel > 0 && parsed.level > state.previousLevel + 1) {
    pushIssue(
      state.issues,
      lineNumber,
      "MD001",
      `Expected: h${state.previousLevel + 1}; Actual: h${parsed.level}`,
    );
  }
  state.previousLevel = parsed.level;
  checkHeadingSpacingAndBlanks(state.doc, idx, parsed, state.config, state.issues);
  if (
    state.isMd024Enabled &&
    recordDuplicateHeading(
      parsed,
      state.shouldCheckSiblingsOnly,
      state.seenGlobal,
      state.seenByLevel,
    )
  ) {
    pushIssue(state.issues, lineNumber, "MD024");
  }
  if (state.isMd025Enabled && parsed.level === state.topLevelHeading) {
    if (state.hasSeenTopLevel) {
      pushIssue(state.issues, lineNumber, "MD025");
    } else {
      state.hasSeenTopLevel = true;
    }
  }
};

const checkHeadingRules = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const md001 = markdownSyntaxService.resolveRuleSetting(config, "MD001");
  const md018 = markdownSyntaxService.resolveRuleSetting(config, "MD018");
  const md024 = markdownSyntaxService.resolveRuleSetting(config, "MD024");
  const md025 = markdownSyntaxService.resolveRuleSetting(config, "MD025");

  const titlePattern = markdownSyntaxService.readStrOpt(
    md025.options,
    "front_matter_title",
    "^\\s*title\\s*[:=]",
  );

  const state: HeadingCheckState = {
    doc,
    config,
    issues,
    isMd001Enabled: md001.isEnabled,
    isMd018Enabled: md018.isEnabled,
    isMd024Enabled: md024.isEnabled,
    isMd025Enabled: md025.isEnabled,
    shouldCheckSiblingsOnly: markdownSyntaxService.readBoolOpt(
      md024.options,
      "siblings_only",
      false,
    ),
    topLevelHeading: markdownSyntaxService.readNumOpt(md025.options, "level", 1),
    seenGlobal: new Set<string>(),
    seenByLevel: new Map<number, Set<string>>(),
    previousLevel: 0,
    hasSeenTopLevel: markdownSyntaxService.hasFrontmatterTitleKey(
      doc.lines,
      doc.frontmatterEndIndex,
      titlePattern,
    ),
  };

  for (let idx = doc.bodyStartIndex; idx < doc.lines.length; idx += 1) {
    evaluateHeadingAtLine(state, idx);
  }
};

interface WhitespaceCheckState {
  readonly doc: MarkdownDocumentStructure;
  readonly issues: MarkdownLintIssue[];
  readonly isMd009Enabled: boolean;
  readonly isMd010Enabled: boolean;
  readonly isMd012Enabled: boolean;
  readonly isMd013Enabled: boolean;
  readonly brSpaces: number;
  readonly isStrictTrailing: boolean;
  readonly shouldCheckCodeBlockTabs: boolean;
  readonly maxBlanks: number;
  readonly maxLineLength: number;
  consecutiveBlanks: number;
}

const checkTrailingWhitespaceRule = (
  state: WhitespaceCheckState,
  line: string,
  lineNumber: number,
): void => {
  if (!state.isMd009Enabled) {
    return;
  }
  const trailingCount = markdownSyntaxService.countTrailingSpaces(line);
  const isAllowedBreak =
    !state.isStrictTrailing && state.brSpaces >= 2 && trailingCount === state.brSpaces;
  if (trailingCount > 0 && !isAllowedBreak) {
    const expected =
      !state.isStrictTrailing && state.brSpaces >= 2 ? `0 or ${state.brSpaces}` : "0";
    pushIssue(state.issues, lineNumber, "MD009", `Expected: ${expected}; Actual: ${trailingCount}`);
  }
};

const evaluateWhitespaceAtLine = (state: WhitespaceCheckState, idx: number): void => {
  const line = state.doc.lines[idx] ?? "";
  const lineNumber = idx + 1;
  const isFenceLine = state.doc.isFenceLineFlags[idx] === true;

  if (state.isMd010Enabled && (!isFenceLine || state.shouldCheckCodeBlockTabs)) {
    const tabIndex = line.indexOf("\t");
    if (tabIndex >= 0) {
      pushIssue(state.issues, lineNumber, "MD010", `Column: ${tabIndex + 1}`);
    }
  }
  if (isFenceLine) {
    state.consecutiveBlanks = 0;
    return;
  }
  checkTrailingWhitespaceRule(state, line, lineNumber);
  if (markdownSyntaxService.isBlankLine(line)) {
    state.consecutiveBlanks += 1;
    if (state.isMd012Enabled && state.consecutiveBlanks > state.maxBlanks) {
      pushIssue(
        state.issues,
        lineNumber,
        "MD012",
        `Expected: ${state.maxBlanks}; Actual: ${state.consecutiveBlanks}`,
      );
    }
  } else {
    state.consecutiveBlanks = 0;
  }
  if (state.isMd013Enabled && line.length > state.maxLineLength) {
    pushIssue(
      state.issues,
      lineNumber,
      "MD013",
      `Expected: ${state.maxLineLength}; Actual: ${line.length}`,
    );
  }
};

const checkWhitespaceAndLengthRules = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const md009 = markdownSyntaxService.resolveRuleSetting(config, "MD009");
  const md010 = markdownSyntaxService.resolveRuleSetting(config, "MD010");
  const md012 = markdownSyntaxService.resolveRuleSetting(config, "MD012");
  const md013 = markdownSyntaxService.resolveRuleSetting(config, "MD013");

  const state: WhitespaceCheckState = {
    doc,
    issues,
    isMd009Enabled: md009.isEnabled,
    isMd010Enabled: md010.isEnabled,
    isMd012Enabled: md012.isEnabled,
    isMd013Enabled: md013.isEnabled,
    brSpaces: markdownSyntaxService.readNumOpt(md009.options, "br_spaces", 2),
    isStrictTrailing: markdownSyntaxService.readBoolOpt(md009.options, "strict", false),
    shouldCheckCodeBlockTabs: markdownSyntaxService.readBoolOpt(md010.options, "code_blocks", true),
    maxBlanks: markdownSyntaxService.readNumOpt(md012.options, "maximum", 1),
    maxLineLength: markdownSyntaxService.readNumOpt(md013.options, "line_length", 80),
    consecutiveBlanks: 0,
  };

  for (let idx = doc.bodyStartIndex; idx < doc.lines.length; idx += 1) {
    evaluateWhitespaceAtLine(state, idx);
  }
};

const checkFenceRules = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const md031 = markdownSyntaxService.resolveRuleSetting(config, "MD031");
  const md040 = markdownSyntaxService.resolveRuleSetting(config, "MD040");

  for (let idx = doc.bodyStartIndex; idx < doc.lines.length; idx += 1) {
    const lineNumber = idx + 1;
    if (doc.isFenceOpenFlags[idx]) {
      if (
        md031.isEnabled &&
        idx > doc.bodyStartIndex &&
        !markdownSyntaxService.isBlankLine(doc.lines[idx - 1] ?? "")
      ) {
        pushIssue(issues, lineNumber, "MD031");
      }
      if (md040.isEnabled && (doc.fenceOpenings.get(idx)?.infoString.length ?? 1) === 0) {
        pushIssue(issues, lineNumber, "MD040");
      }
      continue;
    }
    if (
      doc.isFenceCloseFlags[idx] &&
      md031.isEnabled &&
      idx + 1 < doc.lines.length &&
      !markdownSyntaxService.isBlankLine(doc.lines[idx + 1] ?? "")
    ) {
      pushIssue(issues, lineNumber, "MD031");
    }
  }
};

const isFollowedByNonBlankOutsideList = (doc: MarkdownDocumentStructure, idx: number): boolean => {
  if (idx + 1 >= doc.lines.length) {
    return false;
  }
  const nextLine = doc.lines[idx + 1] ?? "";
  if (markdownSyntaxService.isBlankLine(nextLine)) {
    return false;
  }
  const isNextPartOfList =
    markdownSyntaxService.isListItemMarker(nextLine) ||
    markdownSyntaxService.isListContinuationLine(
      nextLine,
      doc.isFenceOpenFlags[idx + 1] === true,
      markdownSyntaxService.parseAtxHeading(nextLine) !== null,
    );
  return !isNextPartOfList;
};

const evaluateListLine = (
  doc: MarkdownDocumentStructure,
  idx: number,
  isPreviousLineInList: boolean,
  issues: MarkdownLintIssue[],
): boolean => {
  if (doc.isFenceLineFlags[idx]) {
    return false;
  }
  const line = doc.lines[idx] ?? "";
  const lineNumber = idx + 1;
  const isMarker = markdownSyntaxService.isListItemMarker(line);
  const isHeading = markdownSyntaxService.parseAtxHeading(line) !== null;
  const isCurrentInList: boolean =
    isMarker ||
    (isPreviousLineInList && markdownSyntaxService.isListContinuationLine(line, false, isHeading));

  if (
    isMarker &&
    !isPreviousLineInList &&
    idx > doc.bodyStartIndex &&
    !markdownSyntaxService.isBlankLine(doc.lines[idx - 1] ?? "")
  ) {
    pushIssue(issues, lineNumber, "MD032");
  }
  if (isCurrentInList && isFollowedByNonBlankOutsideList(doc, idx)) {
    pushIssue(issues, lineNumber, "MD032");
  }
  return isCurrentInList;
};

const checkListRules = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const md032 = markdownSyntaxService.resolveRuleSetting(config, "MD032");
  if (!md032.isEnabled) {
    return;
  }

  let isPreviousLineInList = false;
  for (let idx = doc.bodyStartIndex; idx < doc.lines.length; idx += 1) {
    isPreviousLineInList = evaluateListLine(doc, idx, isPreviousLineInList, issues);
  }
};

const checkDocumentBoundaryRules = (
  doc: MarkdownDocumentStructure,
  config: MarkdownLintConfig,
  issues: MarkdownLintIssue[],
): void => {
  const md041 = markdownSyntaxService.resolveRuleSetting(config, "MD041");
  const md047 = markdownSyntaxService.resolveRuleSetting(config, "MD047");

  if (md041.isEnabled) {
    const requiredLevel = markdownSyntaxService.readNumOpt(md041.options, "level", 1);
    const titlePattern = markdownSyntaxService.readStrOpt(
      md041.options,
      "front_matter_title",
      "^\\s*title\\s*[:=]",
    );
    const hasTitle = markdownSyntaxService.hasFrontmatterTitleKey(
      doc.lines,
      doc.frontmatterEndIndex,
      titlePattern,
    );
    const firstIdx = hasTitle
      ? -1
      : markdownSyntaxService.findFirstVisibleBodyLineIndex(doc.lines, doc.bodyStartIndex);
    if (firstIdx >= 0) {
      const parsed = markdownSyntaxService.parseAtxHeading(doc.lines[firstIdx] ?? "");
      const isTopHeading =
        parsed !== null &&
        parsed.kind === "valid" &&
        parsed.level === requiredLevel &&
        parsed.leadingSpaces === 0;
      if (!isTopHeading) {
        pushIssue(issues, firstIdx + 1, "MD041");
      }
    }
  }
  if (md047.isEnabled && !doc.hasTrailingNewline) {
    pushIssue(issues, doc.lines.length, "MD047");
  }
};

class MarkdownRuleService {
  public lint(content: string, config?: MarkdownLintConfig): readonly MarkdownLintIssue[] {
    if (content.length === 0) {
      return [];
    }
    const activeConfig = config ?? DEFAULT_MARKDOWN_LINT_CONFIG;
    const doc = markdownSyntaxService.parseDocument(content);
    const issues: MarkdownLintIssue[] = [];

    checkHeadingRules(doc, activeConfig, issues);
    checkWhitespaceAndLengthRules(doc, activeConfig, issues);
    checkFenceRules(doc, activeConfig, issues);
    checkListRules(doc, activeConfig, issues);
    checkDocumentBoundaryRules(doc, activeConfig, issues);

    return issues.sort((left, right) =>
      left.lineNumber !== right.lineNumber
        ? left.lineNumber - right.lineNumber
        : left.ruleCode.localeCompare(right.ruleCode),
    );
  }

  public fix(content: string, config?: MarkdownLintConfig): string {
    return markdownFixService.fix(content, config);
  }
}

export const markdownRuleService = new MarkdownRuleService();
