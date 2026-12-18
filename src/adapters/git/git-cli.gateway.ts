import { execFile } from "node:child_process";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { GitWorkflowConfig } from "../../domain/setup/config.js";
import {
  findBlockedSecretFiles,
  formatConventionalCommit,
  type CommitOutcome,
  type CommitRequest,
  type GitWorkflowGateway,
  type MergeBranchOutcome,
  type MergeBranchRequest,
  type PrepareWorktreeOutcome,
  type PrepareWorktreeRequest,
} from "../../domain/git/git-commit.js";
import { isPlainRecord } from "../system/filesystem-path.js";

const execFileAsync = promisify(execFile);
const KEBAB_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NOISE_LINE_PATTERN = /^(\[STARTED\]|\[COMPLETED\]|⚠ Skipping backup|Preparing lint-staged)/;
const BRANCH_REF_PREFIX = "refs/heads/";

interface WorktreeInfo {
  readonly worktreePath: string;
  readonly branch: string | null;
}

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

function parsePorcelainWorktrees(rawOutput: string): readonly WorktreeInfo[] {
  const entries: WorktreeInfo[] = [];
  let currentWorktreePath: string | null = null;
  let currentBranch: string | null = null;

  for (const rawLine of rawOutput.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0) {
      if (currentWorktreePath !== null) {
        entries.push({ worktreePath: currentWorktreePath, branch: currentBranch });
        currentWorktreePath = null;
        currentBranch = null;
      }
      continue;
    }
    if (line.startsWith("worktree ")) {
      currentWorktreePath = line.slice("worktree ".length).trim();
    } else if (line.startsWith("branch ")) {
      const refName = line.slice("branch ".length).trim();
      currentBranch = refName.startsWith(BRANCH_REF_PREFIX)
        ? refName.slice(BRANCH_REF_PREFIX.length)
        : refName;
    }
  }

  if (currentWorktreePath !== null) {
    entries.push({ worktreePath: currentWorktreePath, branch: currentBranch });
  }

  return entries;
}

export class GitCliGateway implements GitWorkflowGateway {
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

    if (request.allowSecretFiles !== true) {
      const blockedSecrets = findBlockedSecretFiles(stagedFiles);
      if (blockedSecrets.length > 0) {
        await this.runGit(request.repoPath, ["reset", "HEAD", "--", ...blockedSecrets]);
        throw new Error(
          `Refusing to commit potential secret file(s): ${blockedSecrets.join(", ")}. Add them to .gitignore or pass explicit safe files.`,
        );
      }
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

  public async mergeIntoDev(request: MergeBranchRequest): Promise<MergeBranchOutcome> {
    const callerPath = await realpath(request.repoPath);
    const devBranch = this.workflowConfig.devBranch;
    const hasDevBranch = await this.hasLocalBranch(callerPath, devBranch);
    if (!hasDevBranch) {
      throw new Error(`Target integration branch '${devBranch}' does not exist.`);
    }

    const sourceBranch = await this.resolveSourceBranchForMerge(callerPath, request.branch);
    const worktrees = await this.listWorktrees(callerPath);
    const sourceWorktree = worktrees.find((entry) => entry.branch === sourceBranch);
    const devWorktree = worktrees.find((entry) => entry.branch === devBranch);

    await this.assertCleanWorktrees([
      callerPath,
      sourceWorktree?.worktreePath,
      devWorktree?.worktreePath,
    ]);

    const commitCount = await this.countCommitsAhead(callerPath, devBranch, sourceBranch);
    if (commitCount === 0) {
      const callerCurrentBranch = await this.readCurrentBranchOrNull(callerPath);
      if (devWorktree === undefined && callerCurrentBranch === sourceBranch) {
        await this.runGit(callerPath, ["switch", devBranch]);
      }
      const isBranchDeleted =
        request.shouldDeleteBranch === true
          ? await this.deleteBranchIfUncheckedOut(callerPath, sourceBranch)
          : false;
      const shortSha = (await this.runGit(callerPath, ["rev-parse", "--short", devBranch])).trim();
      return {
        status: "noop",
        sourceBranch,
        targetBranch: devBranch,
        shortSha,
        isBranchDeleted,
      };
    }

    let rebaseWorktreePath: string;
    let restoreBranchOnAbort: string | null = null;
    if (sourceWorktree !== undefined) {
      rebaseWorktreePath = sourceWorktree.worktreePath;
    } else {
      restoreBranchOnAbort = await this.readCurrentBranchOrNull(callerPath);
      await this.runGit(callerPath, ["switch", sourceBranch]);
      rebaseWorktreePath = callerPath;
    }

    const conflictingFiles = await this.tryRebaseOntoDev(
      rebaseWorktreePath,
      devBranch,
      callerPath,
      restoreBranchOnAbort,
    );
    if (conflictingFiles !== null) {
      return {
        status: "conflict",
        sourceBranch,
        targetBranch: devBranch,
        conflictingFiles,
      };
    }

    await this.fastForwardDevBranch(callerPath, rebaseWorktreePath, sourceBranch, devBranch);

    const isBranchDeleted =
      request.shouldDeleteBranch === true
        ? await this.deleteBranchIfUncheckedOut(callerPath, sourceBranch)
        : false;
    const shortSha = (await this.runGit(callerPath, ["rev-parse", "--short", devBranch])).trim();

    return {
      status: "merged",
      sourceBranch,
      targetBranch: devBranch,
      shortSha,
      commitCount,
      isBranchDeleted,
    };
  }

  public async prepareWorktree(request: PrepareWorktreeRequest): Promise<PrepareWorktreeOutcome> {
    const callerPath = await realpath(request.repoPath);
    const devBranch = this.workflowConfig.devBranch;
    const targetBranch = request.branch.trim();

    if (targetBranch === this.workflowConfig.mainBranch || targetBranch === devBranch) {
      throw new Error(
        `Cannot prepare a feature worktree for protected branch '${targetBranch}'. Use '<prefix>/<kebab-name>'.`,
      );
    }

    this.validateBranchName(targetBranch);

    const hasDevBranch = await this.hasLocalBranch(callerPath, devBranch);
    if (!hasDevBranch) {
      throw new Error(`Target integration branch '${devBranch}' does not exist.`);
    }

    const worktrees = await this.listWorktrees(callerPath);
    const existingWorktree = worktrees.find((entry) => entry.branch === targetBranch);
    if (existingWorktree !== undefined) {
      const shortSha = (
        await this.runGit(existingWorktree.worktreePath, ["rev-parse", "--short", "HEAD"])
      ).trim();
      return {
        status: "reused",
        branch: targetBranch,
        baseBranch: devBranch,
        worktreePath: existingWorktree.worktreePath,
        shortSha,
      };
    }

    const repoRootPath = await this.resolveCanonicalPath(
      (await this.runGit(callerPath, ["rev-parse", "--show-toplevel"])).trim(),
    );
    const defaultSlug = targetBranch.replace(/\//g, "-");
    const destinationPath =
      request.worktreePath !== undefined && request.worktreePath.trim().length > 0
        ? path.resolve(request.worktreePath)
        : path.join(path.dirname(repoRootPath), `${path.basename(repoRootPath)}-wt-${defaultSlug}`);

    const hasExistingBranch = await this.hasLocalBranch(callerPath, targetBranch);
    if (hasExistingBranch) {
      await this.runGit(callerPath, ["worktree", "add", destinationPath, targetBranch]);
    } else {
      await this.runGit(callerPath, [
        "worktree",
        "add",
        "-b",
        targetBranch,
        destinationPath,
        devBranch,
      ]);
    }

    const canonicalWorktreePath = await this.resolveCanonicalPath(destinationPath);
    const shortSha = (
      await this.runGit(canonicalWorktreePath, ["rev-parse", "--short", "HEAD"])
    ).trim();

    return {
      status: "created",
      branch: targetBranch,
      baseBranch: devBranch,
      worktreePath: canonicalWorktreePath,
      shortSha,
    };
  }

  private async resolveWritableBranch(
    repoPath: string,
    requestedBranch: string | undefined,
  ): Promise<string> {
    const currentBranch = await this.readCurrentBranchOrNull(repoPath);
    const trimmedRequested = requestedBranch?.trim();

    let activeBranch: string;
    if (trimmedRequested !== undefined && trimmedRequested.length > 0) {
      activeBranch = await this.ensureTargetBranch(repoPath, currentBranch, trimmedRequested);
    } else if (currentBranch !== null) {
      activeBranch = currentBranch;
    } else {
      throw new Error(
        "Repository is in detached HEAD state. Specify 'branch' (e.g. 'feat/<name>') explicitly.",
      );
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
    currentBranch: string | null,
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

    const { devBranch } = this.workflowConfig;
    const hasDevBranch = await this.hasLocalBranch(repoPath, devBranch);

    if (hasDevBranch) {
      const currentSha = (await this.runGit(repoPath, ["rev-parse", "HEAD"])).trim();
      const devSha = (await this.runGit(repoPath, ["rev-parse", devBranch])).trim();
      if (currentBranch !== devBranch && currentSha !== devSha) {
        const hasDirtyTree = await this.hasWorkingTreeChanges(repoPath);
        if (hasDirtyTree) {
          const sourceLabel = currentBranch ?? "detached HEAD";
          throw new Error(
            `Cannot create '${targetBranch}' from '${sourceLabel}' with uncommitted changes because '${sourceLabel}' differs from '${devBranch}'. Switch to '${devBranch}' first.`,
          );
        }
        await this.runGit(repoPath, ["switch", "-c", targetBranch, devBranch]);
        return targetBranch;
      }
    }

    await this.runGit(repoPath, ["switch", "-c", targetBranch]);
    return targetBranch;
  }

  private async resolveSourceBranchForMerge(
    callerPath: string,
    explicitBranch: string | undefined,
  ): Promise<string> {
    const trimmedBranch = explicitBranch?.trim();
    let sourceBranch: string;
    if (trimmedBranch !== undefined && trimmedBranch.length > 0) {
      sourceBranch = trimmedBranch;
    } else {
      const currentBranch = await this.readCurrentBranchOrNull(callerPath);
      if (currentBranch === null) {
        throw new Error(
          "Repository is in detached HEAD state. Specify 'branch' (e.g. 'feat/<name>') explicitly.",
        );
      }
      sourceBranch = currentBranch;
    }

    const { mainBranch, devBranch } = this.workflowConfig;
    if (sourceBranch === mainBranch || sourceBranch === devBranch) {
      throw new Error(
        `Cannot merge protected branch '${sourceBranch}' into '${devBranch}'. Specify a feature or fix branch (e.g. 'feat/<name>').`,
      );
    }

    this.validateBranchName(sourceBranch);
    const hasSourceBranch = await this.hasLocalBranch(callerPath, sourceBranch);
    if (!hasSourceBranch) {
      throw new Error(`Branch '${sourceBranch}' does not exist.`);
    }

    return sourceBranch;
  }

  private async tryRebaseOntoDev(
    rebaseWorktreePath: string,
    devBranch: string,
    callerPath: string,
    restoreBranchOnAbort: string | null,
  ): Promise<readonly string[] | null> {
    try {
      await this.runGit(rebaseWorktreePath, ["rebase", devBranch]);
      return null;
    } catch {
      const conflictingFiles = await this.readConflictingFiles(rebaseWorktreePath);
      await this.abortRebaseSafely(rebaseWorktreePath);
      if (restoreBranchOnAbort !== null) {
        await this.runGit(callerPath, ["switch", restoreBranchOnAbort]);
      }
      return conflictingFiles;
    }
  }

  private async fastForwardDevBranch(
    callerPath: string,
    rebaseWorktreePath: string,
    sourceBranch: string,
    devBranch: string,
  ): Promise<void> {
    const updatedWorktrees = await this.listWorktrees(callerPath);
    const activeDevWorktree = updatedWorktrees.find((entry) => entry.branch === devBranch);

    if (activeDevWorktree !== undefined) {
      await this.runGit(activeDevWorktree.worktreePath, ["merge", "--ff-only", sourceBranch]);
      return;
    }

    await this.runGit(rebaseWorktreePath, ["switch", devBranch]);
    await this.runGit(rebaseWorktreePath, ["merge", "--ff-only", sourceBranch]);
  }

  private async deleteBranchIfUncheckedOut(
    callerPath: string,
    branchName: string,
  ): Promise<boolean> {
    const updatedWorktrees = await this.listWorktrees(callerPath);
    const isCheckedOutElsewhere = updatedWorktrees.some((entry) => entry.branch === branchName);
    if (isCheckedOutElsewhere) {
      return false;
    }

    await this.runGit(callerPath, ["branch", "-d", branchName]);
    return true;
  }

  private async listWorktrees(repoPath: string): Promise<readonly WorktreeInfo[]> {
    const rawOutput = await this.runGit(repoPath, ["worktree", "list", "--porcelain"]);
    const rawEntries = parsePorcelainWorktrees(rawOutput);
    return Promise.all(
      rawEntries.map(async (entry) => ({
        worktreePath: await this.resolveCanonicalPath(entry.worktreePath),
        branch: entry.branch,
      })),
    );
  }

  private async resolveCanonicalPath(dirPath: string): Promise<string> {
    try {
      return await realpath(dirPath);
    } catch {
      return path.resolve(dirPath);
    }
  }

  private async assertCleanWorktrees(paths: readonly (string | undefined)[]): Promise<void> {
    const uniquePaths = new Set<string>();
    for (const candidate of paths) {
      if (candidate !== undefined) {
        uniquePaths.add(candidate);
      }
    }

    for (const worktreePath of uniquePaths) {
      const hasDirtyTree = await this.hasWorkingTreeChanges(worktreePath);
      if (hasDirtyTree) {
        throw new Error(
          `Working tree at '${worktreePath}' has uncommitted changes. Commit or stash before merging into '${this.workflowConfig.devBranch}'.`,
        );
      }
    }
  }

  private async hasWorkingTreeChanges(repoPath: string): Promise<boolean> {
    const statusOutput = await this.runGit(repoPath, ["status", "--porcelain"]);
    return statusOutput.trim().length > 0;
  }

  private async countCommitsAhead(
    repoPath: string,
    baseBranch: string,
    headBranch: string,
  ): Promise<number> {
    const output = await this.runGit(repoPath, [
      "rev-list",
      "--count",
      `${baseBranch}..${headBranch}`,
    ]);
    return Number.parseInt(output.trim(), 10);
  }

  private async readConflictingFiles(repoPath: string): Promise<readonly string[]> {
    try {
      const output = await this.runGit(repoPath, ["diff", "--name-only", "--diff-filter=U"]);
      return output
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    } catch {
      return [];
    }
  }

  private async abortRebaseSafely(repoPath: string): Promise<void> {
    try {
      await this.runGit(repoPath, ["rebase", "--abort"]);
    } catch {
      return;
    }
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

  private async readCurrentBranchOrNull(repoPath: string): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync(
        "git",
        ["symbolic-ref", "--quiet", "--short", "HEAD"],
        {
          cwd: repoPath,
        },
      );
      const trimmed = stdout.trim();
      return trimmed.length > 0 ? trimmed : null;
    } catch {
      return null;
    }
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
