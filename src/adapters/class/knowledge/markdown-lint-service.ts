import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { markdownRuleService } from "../../../domain/class/knowledge/markdown-rule-service.js";
import type { ChangeViolation } from "../../../domain/model/change-verification.js";
import type { KnowledgeAuditIssue } from "../../../domain/model/knowledge.js";
import {
  DEFAULT_MARKDOWN_LINT_CONFIG,
  type MarkdownLintConfig,
  type MarkdownLintIssue,
  type MarkdownRuleSetting,
} from "../../../domain/model/markdown-lint-config.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

const MARKDOWN_FILE_PATTERN = /\.mdx?$/i;
const IGNORED_DIRECTORY_NAMES: ReadonlySet<string> = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
]);

const formatLintErrorDetail = (item: MarkdownLintIssue): string => {
  const ruleLabel = [item.ruleCode, ...item.ruleAliases].join("/");
  const baseDetail = `${ruleLabel}: ${item.description}`;
  if (item.detail !== null && item.detail.length > 0) {
    return `${baseDetail} (${item.detail})`;
  }
  return baseDetail;
};

const collectMarkdownFilesRecursively = async (directoryPath: string): Promise<string[]> => {
  const entries = await readdir(directoryPath, { withFileTypes: true });
  const collected: string[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORY_NAMES.has(entry.name)) {
        const nested = await collectMarkdownFilesRecursively(path.join(directoryPath, entry.name));
        collected.push(...nested);
      }
      continue;
    }

    if (entry.isFile() && MARKDOWN_FILE_PATTERN.test(entry.name)) {
      collected.push(path.join(directoryPath, entry.name));
    }
  }

  return collected.sort((left, right) => left.localeCompare(right));
};

const toChangeViolation = (filePath: string, item: MarkdownLintIssue): ChangeViolation => {
  return {
    ruleId: "markdown-lint",
    severity: "error",
    filePath,
    lineNumber: item.lineNumber,
    detail: formatLintErrorDetail(item),
  };
};

const parseMarkdownConfigObject = (rawJson: string): MarkdownLintConfig => {
  const parsed: unknown = JSON.parse(rawJson);
  if (!filesystemPathService.isPlainRecord(parsed)) {
    return {};
  }
  const normalized: Record<string, MarkdownRuleSetting> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "boolean") {
      normalized[key] = value;
    } else if (filesystemPathService.isPlainRecord(value)) {
      normalized[key] = value;
    }
  }
  return normalized;
};

class MarkdownLintService {
  public resolveWorkspaceConfig(workspaceRoot: string): MarkdownLintConfig {
    const configPath = path.join(workspaceRoot, ".markdownlint.json");
    if (!existsSync(configPath)) {
      return DEFAULT_MARKDOWN_LINT_CONFIG;
    }

    try {
      const rawJson = readFileSync(configPath, "utf8");
      const loadedConfig = parseMarkdownConfigObject(rawJson);
      return {
        ...DEFAULT_MARKDOWN_LINT_CONFIG,
        ...loadedConfig,
      };
    } catch {
      return DEFAULT_MARKDOWN_LINT_CONFIG;
    }
  }

  public lintMarkdownContent(
    filePath: string,
    content: string,
    config?: MarkdownLintConfig,
  ): readonly ChangeViolation[] {
    if (!MARKDOWN_FILE_PATTERN.test(filePath)) {
      return [];
    }

    const activeConfig = config ?? DEFAULT_MARKDOWN_LINT_CONFIG;
    const issues = markdownRuleService.lint(content, activeConfig);
    return issues.map((item) => toChangeViolation(filePath, item));
  }

  public lintPlaybookContent(
    slug: string,
    sourcePath: string,
    rawMarkdown: string,
  ): readonly KnowledgeAuditIssue[] {
    const violations = this.lintMarkdownContent(
      sourcePath,
      rawMarkdown,
      DEFAULT_MARKDOWN_LINT_CONFIG,
    );
    return violations.map((violation) => ({
      slug,
      sourcePath,
      severity: violation.severity,
      message: `Line ${violation.lineNumber ?? 1} ${violation.detail}`,
    }));
  }

  public async lintWorkspaceFiles(
    workspaceRoot: string,
    targetFiles: readonly string[],
    shouldFix: boolean,
  ): Promise<readonly ChangeViolation[]> {
    const resolvedRoot = path.resolve(workspaceRoot);
    const config = this.resolveWorkspaceConfig(resolvedRoot);
    const resolvedFiles =
      targetFiles.length > 0
        ? targetFiles
            .map((filePath) => path.resolve(resolvedRoot, filePath))
            .filter((filePath) => MARKDOWN_FILE_PATTERN.test(filePath) && existsSync(filePath))
        : await collectMarkdownFilesRecursively(resolvedRoot);

    if (resolvedFiles.length === 0) {
      return [];
    }

    const violations: ChangeViolation[] = [];
    for (const filePath of resolvedFiles) {
      const originalContent = await readFile(filePath, "utf8");
      let finalContent = originalContent;
      if (shouldFix) {
        const fixedContent = markdownRuleService.fix(originalContent, config);
        if (fixedContent !== originalContent) {
          await writeFile(filePath, fixedContent, "utf8");
          finalContent = fixedContent;
        }
      }
      const relativePath = path.relative(resolvedRoot, filePath).replace(/\\/g, "/");
      const fileErrors = markdownRuleService.lint(finalContent, config);
      for (const item of fileErrors) {
        violations.push(toChangeViolation(relativePath, item));
      }
    }

    return violations;
  }
}

export const markdownLintService = new MarkdownLintService();
