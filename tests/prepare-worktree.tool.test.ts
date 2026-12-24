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
import { PrepareWorktreeTool } from "../src/mcp/class/tools/prepare-worktree-tool.js";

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
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "xim-wt-tool-test-"));
  await runGit(repoDir, ["init", "-b", "main"]);
  await runGit(repoDir, ["config", "user.name", "Xim Test"]);
  await runGit(repoDir, ["config", "user.email", "xim@example.com"]);
  await writeFile(path.join(repoDir, "README.md"), "# test\n", "utf8");
  await runGit(repoDir, ["add", "-A"]);
  await runGit(repoDir, ["commit", "-m", "chore: initial commit"]);
  await runGit(repoDir, ["switch", "-c", "dev"]);
  return repoDir;
}

void describe("PrepareWorktreeTool (xim_prepare_worktree)", () => {
  void it("creates and reuses isolated worktrees off dev, then commits and merges back linearly", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    const worktreeRoot = await mkdtemp(path.join(os.tmpdir(), "xim-wt-dest-"));
    const targetWorktreeDir = path.join(worktreeRoot, "slice-a");

    try {
      const gateway = new GitCliGateway(TEST_WORKFLOW_CONFIG);
      const prepareTool = new PrepareWorktreeTool(gateway);
      const commitTool = new CreateCommitTool(gateway);
      const mergeTool = new MergeBranchTool(gateway);

      const created = await prepareTool.execute({
        cwd: repoDir,
        branch: "feat/slice-a",
        worktreePath: targetWorktreeDir,
      });
      assert.equal(created.isError, undefined);
      assert.match(
        created.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/slice-a\] worktree created at .+ \(base: dev\)$/,
      );

      const reused = await prepareTool.execute({
        cwd: repoDir,
        branch: "feat/slice-a",
      });
      assert.equal(reused.isError, undefined);
      assert.match(
        reused.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/slice-a\] worktree reused at .+ \(base: dev\)$/,
      );

      await writeFile(path.join(targetWorktreeDir, "slice-a.ts"), "export const sliceA = 1;\n");
      const committed = await commitTool.execute({
        cwd: targetWorktreeDir,
        type: "feat",
        scope: "wt",
        subject: "add slice a",
      });
      assert.equal(committed.isError, undefined);

      const merged = await mergeTool.execute({ cwd: targetWorktreeDir });
      assert.equal(merged.isError, undefined);
      const mergedContent = await readFile(path.join(repoDir, "slice-a.ts"), "utf8");
      assert.match(mergedContent, /sliceA = 1/);
    } finally {
      await rm(worktreeRoot, { recursive: true, force: true });
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("blocks protected branches and invalid branch names", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const prepareTool = new PrepareWorktreeTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const devAttempt = await prepareTool.execute({ cwd: repoDir, branch: "dev" });
      assert.equal(devAttempt.isError, true);
      assert.match(devAttempt.content[0]?.text ?? "", /protected branch 'dev'/);

      const invalidAttempt = await prepareTool.execute({ cwd: repoDir, branch: "Bad_Branch" });
      assert.equal(invalidAttempt.isError, true);
      assert.match(invalidAttempt.content[0]?.text ?? "", /Invalid branch 'Bad_Branch'/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });
});
