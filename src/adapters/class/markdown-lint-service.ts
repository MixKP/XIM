import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { applyFixes, type Configuration, type LintError } from "markdownlint";
import { lint as lintMarkdownPromise } from "markdownlint/promise";
import { lint as lintMarkdownSync, readConfig as readMarkdownConfigSync } from "markdownlint/sync";
import type { ChangeViolation } from "../../domain/model/change-verification.js";
import type { KnowledgeAuditIssue } from "../../domain/model/knowledge.js";

const MARKDOWN_FILE_PATTERN = /\.mdx?$/i;
const IGNORED_DIRECTORY_NAMES: ReadonlySet<string> = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
]);

const DEFAULT_MARKDOWNLINT_CONFIG: Configuration = {
  default: true,
  MD013: false,
  MD024: {
    siblings_only: true,
  },
  MD025: {
    front_matter_title: "",
  },
  MD060: false,
};

const formatLintErrorDetail = (item: LintError): string => {
  const ruleLabel = item.ruleNames.join("/");
  const baseDetail = `${ruleLabel}: ${item.ruleDescription}`;
  if (item.errorDetail !== null && item.errorDetail.length > 0) {
    return `${baseDetail} (${item.errorDetail})`;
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

const toChangeViolation = (filePath: string, item: LintError): ChangeViolation => {
  return {
    ruleId: "markdown-lint",
    severity: item.severity,
    filePath,
    lineNumber: item.lineNumber,
    detail: formatLintErrorDetail(item),
  };
};

class MarkdownLintService {
  public resolveWorkspaceConfig(workspaceRoot: string): Configuration {
    const configPath = path.join(workspaceRoot, ".markdownlint.json");
    if (!existsSync(configPath)) {
      return DEFAULT_MARKDOWNLINT_CONFIG;
    }

    try {
      const loadedConfig = readMarkdownConfigSync(configPath);
      return {
        ...DEFAULT_MARKDOWNLINT_CONFIG,
        ...loadedConfig,
      };
    } catch {
      return DEFAULT_MARKDOWNLINT_CONFIG;
    }
  }

  public lintMarkdownContent(
    filePath: string,
    content: string,
    config?: Configuration,
  ): readonly ChangeViolation[] {
    if (!MARKDOWN_FILE_PATTERN.test(filePath)) {
      return [];
    }

    const results = lintMarkdownSync({
      strings: { [filePath]: content },
      config: config ?? DEFAULT_MARKDOWNLINT_CONFIG,
      noInlineConfig: true,
    });
    const fileErrors = results[filePath] ?? [];
    return fileErrors.map((item) => toChangeViolation(filePath, item));
  }

  public lintPlaybookContent(
    slug: string,
    sourcePath: string,
    rawMarkdown: string,
  ): readonly KnowledgeAuditIssue[] {
    const violations = this.lintMarkdownContent(
      sourcePath,
      rawMarkdown,
      DEFAULT_MARKDOWNLINT_CONFIG,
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

    if (shouldFix) {
      const initialResults = await lintMarkdownPromise({
        files: resolvedFiles,
        config,
        noInlineConfig: true,
      });
      await this.applyAutoFixes(initialResults);
    }

    const finalResults = await lintMarkdownPromise({
      files: resolvedFiles,
      config,
      noInlineConfig: true,
    });

    const violations: ChangeViolation[] = [];
    for (const filePath of resolvedFiles) {
      const relativePath = path.relative(resolvedRoot, filePath).replace(/\\/g, "/");
      const fileErrors = finalResults[filePath] ?? [];
      for (const item of fileErrors) {
        violations.push(toChangeViolation(relativePath, item));
      }
    }

    return violations;
  }

  private async applyAutoFixes(results: Readonly<Record<string, LintError[]>>): Promise<void> {
    for (const [filePath, fileErrors] of Object.entries(results)) {
      if (fileErrors.length === 0) {
        continue;
      }
      const originalContent = await readFile(filePath, "utf8");
      const fixedContent = applyFixes(originalContent, fileErrors);
      if (fixedContent !== originalContent) {
        await writeFile(filePath, fixedContent, "utf8");
      }
    }
  }
}

export const markdownLintService = new MarkdownLintService();
