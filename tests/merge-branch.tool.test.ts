import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/class/git/git-cli-gateway.js";
import type { GitWorkflowConfig } from "../src/domain/model/setup-config.js";
import { CreateCommitTool } from "../src/mcp/class/tools/create-commit-tool.js";
import { MergeBranchTool } from "../src/mcp/class/tools/merge-branch-tool.js";

const execFileAsync = promisify(execFile);

const TEST_WORKFLOW_CONFIG: GitWorkflowConfig = {
  mainBranch: "main",
  devBranch: "dev",
  branchPrefixes: ["feat", "fix", "refactor", "docs", "test", "chore"],
  blockDirectCommitOnProtectedBranches: true,
  useCommitizenCheck: true,
};

async function runGit(cwd: string, args: readonly string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", [...args], { cwd });
  return stdout.trim();
}

async function createTempRepoWithMainAndDev(): Promise<string> {
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "xim-merge-test-"));
  await runGit(repoDir, ["init", "-b", "main"]);
  await runGit(repoDir, ["config", "user.name", "Xim Test"]);
  await runGit(repoDir, ["config", "user.email", "xim@example.com"]);
  await writeFile(path.join(repoDir, "shared.txt"), "base line\n", "utf8");
  await runGit(repoDir, ["add", "-A"]);
  await runGit(repoDir, ["commit", "-m", "chore: initial commit"]);
  await runGit(repoDir, ["switch", "-c", "dev"]);
  return repoDir;
}

void describe("MergeBranchTool (xim_merge_branch)", () => {
  void it("rebases and fast-forwards feat/<name> into dev linearly, supports delete-branch and noop", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const gateway = new GitCliGateway(TEST_WORKFLOW_CONFIG);
      const commitTool = new CreateCommitTool(gateway);
      const mergeTool = new MergeBranchTool(gateway);

      await writeFile(path.join(repoDir, "feature.ts"), "export const feature = 1;\n", "utf8");
      const commitResponse = await commitTool.execute({
        cwd: repoDir,
        branch: "feat/linear-merge",
        type: "feat",
        scope: "core",
        subject: "add linear feature",
      });
      assert.equal(commitResponse.isError, undefined);

      const mergeResponse = await mergeTool.execute({
        cwd: repoDir,
        shouldDeleteBranch: true,
      });
      assert.equal(mergeResponse.isError, undefined);
      assert.match(
        mergeResponse.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/linear-merge -> dev\] rebased & merged \(1 commit\) \(branch deleted\)$/,
      );

      const currentBranch = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(currentBranch, "dev");

      const devLog = await runGit(repoDir, ["log", "--oneline", "dev"]);
      const logLines = devLog.split("\n");
      assert.equal(logLines.length, 2);
      assert.match(logLines[0] ?? "", /feat\(core\): add linear feature/);

      await runGit(repoDir, ["switch", "-c", "feat/already-synced"]);
      const noopResponse = await mergeTool.execute({
        cwd: repoDir,
        shouldDeleteBranch: true,
      });
      assert.equal(noopResponse.isError, undefined);
      assert.match(
        noopResponse.content[0]?.text ?? "",
        /^noop \[feat\/already-synced -> dev\] already up to date at [0-9a-f]+ \(branch deleted\)$/,
      );
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("rebases and merges parallel subagent git worktrees sequentially into dev without conflicts", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    const worktreeRoot = await mkdtemp(path.join(os.tmpdir(), "xim-worktrees-"));
    const worktreeA = path.join(worktreeRoot, "agent-a");
    const worktreeB = path.join(worktreeRoot, "agent-b");

    try {
      await runGit(repoDir, ["worktree", "add", "-b", "feat/agent-a", worktreeA, "dev"]);
      await runGit(repoDir, ["worktree", "add", "-b", "feat/agent-b", worktreeB, "dev"]);

      const gateway = new GitCliGateway(TEST_WORKFLOW_CONFIG);
      const commitTool = new CreateCommitTool(gateway);
      const mergeTool = new MergeBranchTool(gateway);

      await writeFile(path.join(worktreeA, "alpha.ts"), "export const alpha = 'a';\n", "utf8");
      const commitA = await commitTool.execute({
        cwd: worktreeA,
        type: "feat",
        scope: "alpha",
        subject: "implement alpha slice",
      });
      assert.equal(commitA.isError, undefined);

      await writeFile(path.join(worktreeB, "beta.ts"), "export const beta = 'b';\n", "utf8");
      const commitB = await commitTool.execute({
        cwd: worktreeB,
        type: "feat",
        scope: "beta",
        subject: "implement beta slice",
      });
      assert.equal(commitB.isError, undefined);

      const mergeA = await mergeTool.execute({ cwd: worktreeA });
      assert.equal(mergeA.isError, undefined);
      assert.match(
        mergeA.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/agent-a -> dev\] rebased & merged \(1 commit\)$/,
      );

      const mergeB = await mergeTool.execute({ cwd: worktreeB });
      assert.equal(mergeB.isError, undefined);
      assert.match(
        mergeB.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/agent-b -> dev\] rebased & merged \(1 commit\)$/,
      );

      const mainBranchState = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(mainBranchState, "dev");

      const alphaContent = await readFile(path.join(repoDir, "alpha.ts"), "utf8");
      const betaContent = await readFile(path.join(repoDir, "beta.ts"), "utf8");
      assert.match(alphaContent, /alpha = 'a'/);
      assert.match(betaContent, /beta = 'b'/);

      const devLog = await runGit(repoDir, ["log", "--oneline", "--first-parent", "dev"]);
      assert.equal(devLog.split("\n").length, 3);
    } finally {
      await rm(worktreeRoot, { recursive: true, force: true });
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("aborts rebase cleanly and lists conflicting files when parallel branches collide", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    const worktreeRoot = await mkdtemp(path.join(os.tmpdir(), "xim-conflict-wt-"));
    const worktreeA = path.join(worktreeRoot, "conflict-a");
    const worktreeB = path.join(worktreeRoot, "conflict-b");

    try {
      await runGit(repoDir, ["worktree", "add", "-b", "feat/conflict-a", worktreeA, "dev"]);
      await runGit(repoDir, ["worktree", "add", "-b", "feat/conflict-b", worktreeB, "dev"]);

      const gateway = new GitCliGateway(TEST_WORKFLOW_CONFIG);
      const commitTool = new CreateCommitTool(gateway);
      const mergeTool = new MergeBranchTool(gateway);

      await writeFile(path.join(worktreeA, "shared.txt"), "agent a version\n", "utf8");
      await commitTool.execute({
        cwd: worktreeA,
        type: "feat",
        subject: "update shared from agent a",
      });
      const mergeA = await mergeTool.execute({ cwd: worktreeA });
      assert.equal(mergeA.isError, undefined);

      await writeFile(path.join(worktreeB, "shared.txt"), "agent b version\n", "utf8");
      await commitTool.execute({
        cwd: worktreeB,
        type: "feat",
        subject: "update shared from agent b",
      });

      const mergeB = await mergeTool.execute({ cwd: worktreeB });
      assert.equal(mergeB.isError, true);
      assert.match(
        mergeB.content[0]?.text ?? "",
        /^conflict \[feat\/conflict-b -> dev\] rebase aborted; conflicts in: shared\.txt$/,
      );

      const statusB = await runGit(worktreeB, ["status", "--porcelain"]);
      assert.equal(statusB, "");
      const branchB = await runGit(worktreeB, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(branchB, "feat/conflict-b");
    } finally {
      await rm(worktreeRoot, { recursive: true, force: true });
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("blocks merging protected main or dev branches", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const mergeTool = new MergeBranchTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const devResponse = await mergeTool.execute({ cwd: repoDir });
      assert.equal(devResponse.isError, true);
      assert.match(devResponse.content[0]?.text ?? "", /Cannot merge protected branch 'dev'/);

      const mainResponse = await mergeTool.execute({ cwd: repoDir, branch: "main" });
      assert.equal(mainResponse.isError, true);
      assert.match(mainResponse.content[0]?.text ?? "", /Cannot merge protected branch 'main'/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });
});
