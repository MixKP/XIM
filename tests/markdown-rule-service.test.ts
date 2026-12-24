import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { markdownRuleService } from "../src/domain/class/knowledge/markdown-rule-service.js";
import {
  DEFAULT_MARKDOWN_LINT_CONFIG,
  type MarkdownLintConfig,
} from "../src/domain/model/markdown-lint-config.js";

void describe("markdownRuleService", () => {
  void it("returns no violations and empty fix output for empty markdown", () => {
    assert.deepEqual(markdownRuleService.lint("", DEFAULT_MARKDOWN_LINT_CONFIG), []);
    assert.equal(markdownRuleService.fix("", DEFAULT_MARKDOWN_LINT_CONFIG), "");
  });

  void it("accepts valid markdown with frontmatter, headings, lists, indented fences, tables, and blockquotes", () => {
    const validMarkdown = [
      "---",
      "title: Clean Guide",
      "category: workflow",
      "tags: [docs]",
      "summary: Valid markdown document",
      "isCore: false",
      "---",
      "",
      "# Clean Guide",
      "",
      "## Section A",
      "",
      "- Parent item:",
      "",
      "  ```ts",
      "  const answer = 42;",
      "  ```",
      "",
      "- Another item",
      "  - Nested bullet",
      "  continuation line",
      "",
      "> Quote callout line.",
      "",
      "| Column A | Column B |",
      "| --- | --- |",
      "| 1 | 2 |",
      "",
      "---",
      "",
      "## Section B",
      "",
      "### Notes",
      "",
      "## Section C",
      "",
      "### Notes",
      "",
    ].join("\n");

    const issues = markdownRuleService.lint(validMarkdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(issues, []);
  });

  void it("detects MD001 heading increment jumps", () => {
    const markdown = ["# Title", "", "### Skipped Level", ""].join("\n");
    const issues = markdownRuleService.lint(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);

    assert.equal(issues.length, 1);
    assert.equal(issues[0]?.ruleCode, "MD001");
    assert.equal(issues[0]?.lineNumber, 3);
    assert.equal(issues[0]?.detail, "Expected: h2; Actual: h3");
  });

  void it("enforces MD009 trailing spaces outside fences and respects strict mode and auto-fix", () => {
    const markdown = [
      "# Title   ",
      "",
      "Line with two spaces  ",
      "",
      "```ts",
      "const keepSpaces = 1;   ",
      "```",
      "",
    ].join("\n");

    const defaultIssues = markdownRuleService.lint(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.equal(defaultIssues.length, 1);
    assert.equal(defaultIssues[0]?.ruleCode, "MD009");
    assert.equal(defaultIssues[0]?.lineNumber, 1);

    const strictConfig: MarkdownLintConfig = {
      ...DEFAULT_MARKDOWN_LINT_CONFIG,
      MD009: { strict: true },
    };
    const strictIssues = markdownRuleService.lint(markdown, strictConfig);
    assert.deepEqual(
      strictIssues.map((issue) => issue.lineNumber),
      [1, 3],
    );

    const fixed = markdownRuleService.fix(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(markdownRuleService.lint(fixed, DEFAULT_MARKDOWN_LINT_CONFIG), []);
    assert.ok(fixed.includes("const keepSpaces = 1;   "));
  });

  void it("enforces MD010 hard tabs including code blocks unless disabled and auto-fixes tabs", () => {
    const markdown = ["# Title", "", "```ts", "\tconst x = 1;", "```", ""].join("\n");

    const defaultIssues = markdownRuleService.lint(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.equal(defaultIssues.length, 1);
    assert.equal(defaultIssues[0]?.ruleCode, "MD010");
    assert.equal(defaultIssues[0]?.lineNumber, 4);
    assert.equal(defaultIssues[0]?.detail, "Column: 1");

    const allowCodeBlockTabs: MarkdownLintConfig = {
      ...DEFAULT_MARKDOWN_LINT_CONFIG,
      MD010: { code_blocks: false },
    };
    assert.deepEqual(markdownRuleService.lint(markdown, allowCodeBlockTabs), []);

    const fixed = markdownRuleService.fix(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(markdownRuleService.lint(fixed, DEFAULT_MARKDOWN_LINT_CONFIG), []);
  });

  void it("enforces MD012 multiple blanks outside fences and MD013 when enabled", () => {
    const markdown = [
      "# Title",
      "",
      "",
      "This line is intentionally longer than forty characters.",
      "",
      "```ts",
      "const a = 1;",
      "",
      "",
      "const b = 2;",
      "```",
      "",
    ].join("\n");

    const defaultIssues = markdownRuleService.lint(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(
      defaultIssues.map((issue) => `${issue.ruleCode}:${issue.lineNumber}`),
      ["MD012:3"],
    );

    const lineLengthConfig: MarkdownLintConfig = {
      ...DEFAULT_MARKDOWN_LINT_CONFIG,
      MD013: { line_length: 40 },
    };
    const lengthIssues = markdownRuleService.lint(markdown, lineLengthConfig);
    assert.ok(lengthIssues.some((issue) => issue.ruleCode === "MD013" && issue.lineNumber === 4));

    const fixed = markdownRuleService.fix(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(markdownRuleService.lint(fixed, DEFAULT_MARKDOWN_LINT_CONFIG), []);
  });

  void it("detects and auto-fixes MD018, MD019, MD022, and MD023 heading formatting issues", () => {
    const markdown = [
      "#Title",
      "Paragraph directly below",
      "  ##  Subheading",
      "Another paragraph",
      "",
    ].join("\n");

    const issues = markdownRuleService.lint(markdown, {
      ...DEFAULT_MARKDOWN_LINT_CONFIG,
      MD041: false,
    });
    const ruleCodes = new Set(issues.map((issue) => issue.ruleCode));
    assert.equal(ruleCodes.has("MD018"), true);
    assert.equal(ruleCodes.has("MD023"), true);
    assert.equal(ruleCodes.has("MD022"), true);

    const multiSpaceOnly = ["# Title", "", "##  Extra Space", ""].join("\n");
    const multiSpaceIssues = markdownRuleService.lint(multiSpaceOnly, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.equal(multiSpaceIssues.length, 1);
    assert.equal(multiSpaceIssues[0]?.ruleCode, "MD019");

    const fixed = markdownRuleService.fix(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(markdownRuleService.lint(fixed, DEFAULT_MARKDOWN_LINT_CONFIG), []);
  });

  void it("enforces MD024 duplicate headings for siblings_only and global modes and MD025 single H1", () => {
    const duplicateSibling = ["# Title", "", "## A", "", "### Notes", "", "### Notes", ""].join(
      "\n",
    );
    const siblingIssues = markdownRuleService.lint(duplicateSibling, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(
      siblingIssues.map((issue) => `${issue.ruleCode}:${issue.lineNumber}`),
      ["MD024:7"],
    );

    const crossSectionDup = [
      "# Title",
      "",
      "## A",
      "",
      "### Notes",
      "",
      "## B",
      "",
      "### Notes",
      "",
    ].join("\n");
    assert.deepEqual(markdownRuleService.lint(crossSectionDup, DEFAULT_MARKDOWN_LINT_CONFIG), []);
    const globalIssues = markdownRuleService.lint(crossSectionDup, {
      ...DEFAULT_MARKDOWN_LINT_CONFIG,
      MD024: { siblings_only: false },
    });
    assert.deepEqual(
      globalIssues.map((issue) => `${issue.ruleCode}:${issue.lineNumber}`),
      ["MD024:9"],
    );

    const multipleH1 = ["# First", "", "# Second", ""].join("\n");
    const h1Issues = markdownRuleService.lint(multipleH1, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(
      h1Issues.map((issue) => `${issue.ruleCode}:${issue.lineNumber}`),
      ["MD025:3"],
    );
  });

  void it("enforces MD031, MD032, MD040, MD041, and MD047 and auto-fixes blank lines and EOF newline", () => {
    const markdown = [
      "# Notes   ",
      "",
      "- item:",
      "  ```ts",
      "  const x = 1;",
      "  ```",
      "~~~",
      "no lang",
      "~~~",
    ].join("\n");

    const issues = markdownRuleService.lint(markdown, DEFAULT_MARKDOWN_LINT_CONFIG);
    const codes = new Set(issues.map((issue) => issue.ruleCode));
    assert.equal(codes.has("MD009"), true);
    assert.equal(codes.has("MD031"), true);
    assert.equal(codes.has("MD032"), true);
    assert.equal(codes.has("MD040"), true);
    assert.equal(codes.has("MD047"), true);

    const fixableOnly = [
      "# Notes   ",
      "",
      "Paragraph",
      "1. First ordered item",
      "2. Second ordered item",
      "```ts",
      "const x = 1;",
      "```",
    ].join("\n");
    const fixed = markdownRuleService.fix(fixableOnly, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(markdownRuleService.lint(fixed, DEFAULT_MARKDOWN_LINT_CONFIG), []);

    const missingH1 = ["<!-- intro comment -->", "", "Body without H1", ""].join("\n");
    const h1MissingIssues = markdownRuleService.lint(missingH1, DEFAULT_MARKDOWN_LINT_CONFIG);
    assert.deepEqual(
      h1MissingIssues.map((issue) => issue.ruleCode),
      ["MD041"],
    );
    assert.deepEqual(
      markdownRuleService.lint(missingH1, {
        ...DEFAULT_MARKDOWN_LINT_CONFIG,
        "first-line-heading": false,
      }),
      [],
    );
  });
});
