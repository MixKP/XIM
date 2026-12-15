import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { GitWorkflowConfig } from "../domain/config.js";
import {
  formatConventionalCommit,
  type CommitOutcome,
  type CommitRequest,
  type GitCommitGateway,
} from "../domain/git-commit.js";
import { isPlainRecord } from "./filesystem-path.js";

const execFileAsync = promisify(execFile);
const KEBAB_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NOISE_LINE_PATTERN = /^(\[STARTED\]|\[COMPLETED\]|⚠ Skipping backup|Preparing lint-staged)/;

function formatCompactProcessError(error: unknown): string {
  const stderr = isPlainRecord(error) && typeof error["stderr"] === "string" ? error["stderr"] : "";
  const stdout = isPlainRecord(error) && typeof error["stdout"] === "string" ? error["stdout"] : "";
  const combined = [stderr, stdout]
    .join("\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !NOISE_LINE_PATTERN.test(line));

  if (combined.length > 0) {
    return combined.slice(-20).join("\n");
  }
  return error instanceof Error ? error.message : String(error);
}

export class GitCliGateway implements GitCommitGateway {
  private readonly workflowConfig: GitWorkflowConfig;

  public constructor(workflowConfig: GitWorkflowConfig) {
    this.workflowConfig = workflowConfig;
  }

  public async commit(request: CommitRequest): Promise<CommitOutcome> {
    const { header, fullMessage } = formatConventionalCommit(request);
    const activeBranch = await this.resolveWritableBranch(request.repoPath, request.branch);
    const stagedFiles = await this.stageAndListFiles(request.repoPath, request.files);

    if (stagedFiles.length === 0) {
      return {
        status: "noop",
        branch: activeBranch,
        header,
        stagedFileCount: 0,
      };
    }

    const shortSha = await this.commitMessageWithHooks(request.repoPath, fullMessage);

    return {
      status: "committed",
      branch: activeBranch,
      shortSha,
      header,
      stagedFileCount: stagedFiles.length,
    };
  }

  private async resolveWritableBranch(
    repoPath: string,
    requestedBranch: string | undefined,
  ): Promise<string> {
    let activeBranch = await this.readCurrentBranch(repoPath);

    if (requestedBranch !== undefined && requestedBranch.trim().length > 0) {
      activeBranch = await this.ensureTargetBranch(repoPath, activeBranch, requestedBranch.trim());
    }

    const isProtectedBranch =
      activeBranch === this.workflowConfig.mainBranch ||
      activeBranch === this.workflowConfig.devBranch;

    if (this.workflowConfig.blockDirectCommitOnProtectedBranches && isProtectedBranch) {
      throw new Error(
        `Direct commit on protected branch '${activeBranch}' is blocked. Pass branch='feat/<feature-name>' (branched from '${this.workflowConfig.devBranch}').`,
      );
    }

    return activeBranch;
  }

  private async stageAndListFiles(
    repoPath: string,
    files: readonly string[] | undefined,
  ): Promise<readonly string[]> {
    if (files !== undefined && files.length > 0) {
      await this.runGit(repoPath, ["add", "--", ...files]);
    } else {
      await this.runGit(repoPath, ["add", "-A"]);
    }

    const stagedOutput = await this.runGit(repoPath, ["diff", "--cached", "--name-only"]);
    return stagedOutput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  private async commitMessageWithHooks(repoPath: string, fullMessage: string): Promise<string> {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-commit-"));
    const messageFilePath = path.join(tempDir, "COMMIT_EDITMSG");

    try {
      await writeFile(messageFilePath, `${fullMessage}\n`, "utf8");

      if (this.workflowConfig.useCommitizenCheck && (await this.hasBinary("cz"))) {
        await this.runBinary(repoPath, "cz", ["check", "--commit-msg-file", messageFilePath]);
      }

      await this.runGit(repoPath, ["commit", "-F", messageFilePath]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }

    return (await this.runGit(repoPath, ["rev-parse", "--short", "HEAD"])).trim();
  }

  private async ensureTargetBranch(
    repoPath: string,
    currentBranch: string,
    targetBranch: string,
  ): Promise<string> {
    this.validateBranchName(targetBranch);

    if (currentBranch === targetBranch) {
      return targetBranch;
    }

    const isExistingBranch = await this.hasLocalBranch(repoPath, targetBranch);
    if (isExistingBranch) {
      await this.runGit(repoPath, ["switch", targetBranch]);
      return targetBranch;
    }

    const { mainBranch, devBranch } = this.workflowConfig;
    const hasDevBranch = await this.hasLocalBranch(repoPath, devBranch);

    if (currentBranch === mainBranch && hasDevBranch) {
      const mainSha = (await this.runGit(repoPath, ["rev-parse", mainBranch])).trim();
      const devSha = (await this.runGit(repoPath, ["rev-parse", devBranch])).trim();
      if (mainSha !== devSha) {
        throw new Error(
          `Cannot branch '${targetBranch}' directly from '${mainBranch}'; switch to '${devBranch}' first.`,
        );
      }
      await this.runGit(repoPath, ["switch", devBranch]);
    }

    await this.runGit(repoPath, ["switch", "-c", targetBranch]);
    return targetBranch;
  }

  private validateBranchName(branchName: string): void {
    const slashIndex = branchName.indexOf("/");
    const prefix = slashIndex === -1 ? "" : branchName.slice(0, slashIndex);
    const slug = slashIndex === -1 ? "" : branchName.slice(slashIndex + 1);

    const isAllowedPrefix = this.workflowConfig.branchPrefixes.includes(prefix);
    const isValidSlug = KEBAB_SLUG_PATTERN.test(slug);

    if (!isAllowedPrefix || !isValidSlug) {
      throw new Error(
        `Invalid branch '${branchName}'. Expected '<prefix>/<kebab-name>' with prefix in: ${this.workflowConfig.branchPrefixes.join(", ")}.`,
      );
    }
  }

  private async readCurrentBranch(repoPath: string): Promise<string> {
    const output = await this.runGit(repoPath, ["symbolic-ref", "--short", "HEAD"]);
    return output.trim();
  }

  private async hasLocalBranch(repoPath: string, branchName: string): Promise<boolean> {
    try {
      await execFileAsync("git", ["show-ref", "--verify", "--quiet", `refs/heads/${branchName}`], {
        cwd: repoPath,
      });
      return true;
    } catch {
      return false;
    }
  }

  private async hasBinary(binaryName: string): Promise<boolean> {
    try {
      await execFileAsync("which", [binaryName]);
      return true;
    } catch {
      return false;
    }
  }

  private async runGit(repoPath: string, args: readonly string[]): Promise<string> {
    return this.runBinary(repoPath, "git", args);
  }

  private async runBinary(
    repoPath: string,
    binary: string,
    args: readonly string[],
  ): Promise<string> {
    try {
      const { stdout } = await execFileAsync(binary, [...args], {
        cwd: repoPath,
        maxBuffer: 1024 * 1024 * 4,
      });
      return stdout;
    } catch (error: unknown) {
      throw new Error(formatCompactProcessError(error));
    }
  }
}
