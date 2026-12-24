import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { changeVerificationService } from "../../../domain/class/scan/change-verification-service.js";
import type { ChangeVerifier } from "../../../domain/interface/change-verifier.js";
import type {
  ChangeViolation,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "../../../domain/model/change-verification.js";
import { markdownLintService } from "../knowledge/markdown-lint-service.js";

const execFileAsync = promisify(execFile);
const HUNK_HEADER_PATTERN = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const MAX_UNTRACKED_FILE_BYTES = 512 * 1024;
const GIT_DIFF_TIMEOUT_MS = 30_000;

const parseUnifiedDiffViolations = (
  rawDiff: string,
  inspectedFiles: Set<string>,
): readonly ChangeViolation[] => {
  const violations: ChangeViolation[] = [];
  let currentFilePath: string | null = null;
  let currentLineNumber = 0;

  for (const line of rawDiff.split(/\r?\n/)) {
    if (line.startsWith("+++ b/")) {
      currentFilePath = line.slice("+++ b/".length).trim();
      inspectedFiles.add(currentFilePath);
      violations.push(...changeVerificationService.analyzeChangedFilePath(currentFilePath));
      currentLineNumber = 0;
      continue;
    }

    if (line.startsWith("+++ /dev/null")) {
      currentFilePath = null;
      currentLineNumber = 0;
      continue;
    }

    const hunkMatch = HUNK_HEADER_PATTERN.exec(line);
    if (hunkMatch !== null) {
      currentLineNumber = Number.parseInt(hunkMatch[1] ?? "1", 10);
      continue;
    }

    if (currentFilePath !== null && line.startsWith("+") && !line.startsWith("+++")) {
      const addedContent = line.slice(1);
      violations.push(
        ...changeVerificationService.analyzeAddedCodeLine(
          currentFilePath,
          currentLineNumber,
          addedContent,
        ),
      );
      currentLineNumber += 1;
    }
  }

  return violations;
};

const deduplicateViolations = (
  violations: readonly ChangeViolation[],
): readonly ChangeViolation[] => {
  const seenKeys = new Set<string>();
  const unique: ChangeViolation[] = [];

  for (const violation of violations) {
    const key = `${violation.ruleId}:${violation.filePath}:${violation.lineNumber ?? 0}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      unique.push(violation);
    }
  }

  return unique;
};

export class GitDiffVerifier implements ChangeVerifier {
  public async verify(request: VerifyChangesRequest): Promise<VerifyChangesOutcome> {
    const repoPath = path.resolve(request.repoPath);
    const inspectedFiles = new Set<string>();
    const rawViolations: ChangeViolation[] = [];

    const shouldCheckStagedOnly = request.shouldCheckStagedOnly === true;
    const stagedDiff = await this.runGit(repoPath, ["diff", "--cached", "-U0", "--no-color"]);
    rawViolations.push(...parseUnifiedDiffViolations(stagedDiff, inspectedFiles));

    if (!shouldCheckStagedOnly) {
      const unstagedDiff = await this.runGit(repoPath, ["diff", "-U0", "--no-color"]);
      rawViolations.push(...parseUnifiedDiffViolations(unstagedDiff, inspectedFiles));

      const untrackedFiles = await this.listUntrackedFiles(repoPath);
      for (const relativeFilePath of untrackedFiles) {
        inspectedFiles.add(relativeFilePath);
        rawViolations.push(...changeVerificationService.analyzeChangedFilePath(relativeFilePath));
        const fileViolations = await this.scanUntrackedFileContent(repoPath, relativeFilePath);
        rawViolations.push(...fileViolations);
      }
    }

    const markdownConfig = markdownLintService.resolveWorkspaceConfig(repoPath);
    for (const relativeFilePath of inspectedFiles) {
      const fileContent = await this.readInspectedFileContent(
        repoPath,
        relativeFilePath,
        shouldCheckStagedOnly,
      );
      if (fileContent !== null) {
        rawViolations.push(
          ...changeVerificationService.analyzeCodeFileMetrics(relativeFilePath, fileContent),
          ...markdownLintService.lintMarkdownContent(relativeFilePath, fileContent, markdownConfig),
        );
      }
    }

    const violations = deduplicateViolations(rawViolations);
    if (violations.length === 0) {
      return {
        status: "clean",
        inspectedFileCount: inspectedFiles.size,
      };
    }

    return {
      status: "violations",
      inspectedFileCount: inspectedFiles.size,
      violations,
    };
  }

  private async listUntrackedFiles(repoPath: string): Promise<readonly string[]> {
    const output = await this.runGit(repoPath, ["ls-files", "--others", "--exclude-standard"]);
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  private async scanUntrackedFileContent(
    repoPath: string,
    relativeFilePath: string,
  ): Promise<readonly ChangeViolation[]> {
    const fullPath = path.join(repoPath, relativeFilePath);
    let content: string;
    try {
      content = await readFile(fullPath, "utf8");
    } catch {
      return [];
    }

    if (Buffer.byteLength(content, "utf8") > MAX_UNTRACKED_FILE_BYTES) {
      return [];
    }

    const violations: ChangeViolation[] = [];
    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const lineContent = lines[index] ?? "";
      violations.push(
        ...changeVerificationService.analyzeAddedCodeLine(relativeFilePath, index + 1, lineContent),
      );
    }
    return violations;
  }

  private async readInspectedFileContent(
    repoPath: string,
    relativeFilePath: string,
    shouldCheckStagedOnly: boolean,
  ): Promise<string | null> {
    try {
      const content = shouldCheckStagedOnly
        ? await this.runGit(repoPath, ["show", `:${relativeFilePath}`])
        : await readFile(path.join(repoPath, relativeFilePath), "utf8");
      if (Buffer.byteLength(content, "utf8") > MAX_UNTRACKED_FILE_BYTES) {
        return null;
      }
      return content;
    } catch {
      return null;
    }
  }

  private async runGit(repoPath: string, args: readonly string[]): Promise<string> {
    const { stdout } = await execFileAsync("git", [...args], {
      cwd: repoPath,
      maxBuffer: 1024 * 1024 * 8,
      timeout: GIT_DIFF_TIMEOUT_MS,
    });
    return stdout;
  }
}
