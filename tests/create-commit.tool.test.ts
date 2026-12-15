import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/git-cli.gateway.js";
import type { GitWorkflowConfig } from "../src/domain/config.js";
import { CreateCommitTool } from "../src/mcp/tools/create-commit.tool.js";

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
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "xim-git-test-"));
  await runGit(repoDir, ["init", "-b", "main"]);
  await runGit(repoDir, ["config", "user.name", "Xim Test"]);
  await runGit(repoDir, ["config", "user.email", "xim@example.com"]);
  await writeFile(path.join(repoDir, "README.md"), "# test\n", "utf8");
  await runGit(repoDir, ["add", "-A"]);
  await runGit(repoDir, ["commit", "-m", "chore: initial commit"]);
  await runGit(repoDir, ["switch", "-c", "dev"]);
  return repoDir;
}

void describe("CreateCommitTool (xim_create_commit)", () => {
  void it("blocks direct commits to protected dev and main branches", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await writeFile(path.join(repoDir, "feature.txt"), "hello\n", "utf8");
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const devResponse = await tool.execute({
        cwd: repoDir,
        type: "feat",
        subject: "add feature directly on dev",
      });
      assert.equal(devResponse.isError, true);
      assert.match(devResponse.content[0]?.text ?? "", /protected branch 'dev'/);

      await runGit(repoDir, ["switch", "main"]);
      const mainResponse = await tool.execute({
        cwd: repoDir,
        type: "feat",
        subject: "add feature directly on main",
      });
      assert.equal(mainResponse.isError, true);
      assert.match(mainResponse.content[0]?.text ?? "", /protected branch 'main'/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("creates feat/<name> from dev, commits cleanly, and returns a 1-line receipt", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await writeFile(path.join(repoDir, "token-saver.ts"), "export const value = 1;\n", "utf8");
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const response = await tool.execute({
        cwd: repoDir,
        branch: "feat/token-saver",
        type: "feat",
        scope: "git",
        subject: "add token-saving commit helper.",
      });

      assert.equal(response.isError, undefined);
      const receipt = response.content[0]?.text ?? "";
      assert.match(
        receipt,
        /^ok [0-9a-f]+ \[feat\/token-saver\] feat\(git\): add token-saving commit helper \(1 file\)$/,
      );

      const currentBranch = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(currentBranch, "feat/token-saver");

      const noopResponse = await tool.execute({
        cwd: repoDir,
        type: "feat",
        subject: "nothing changed",
      });
      assert.equal(noopResponse.isError, undefined);
      assert.equal(noopResponse.content[0]?.text, "noop [feat/token-saver] nothing to commit");
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("rejects invalid branch names that violate prefix or kebab-case rules", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await writeFile(path.join(repoDir, "a.txt"), "data\n", "utf8");
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const response = await tool.execute({
        cwd: repoDir,
        branch: "random_branch",
        type: "feat",
        subject: "invalid branch",
      });

      assert.equal(response.isError, true);
      assert.match(response.content[0]?.text ?? "", /Invalid branch 'random_branch'/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("branches new features from dev and blocks dirty branching from diverged sibling branches", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));
      const devSha = await runGit(repoDir, ["rev-parse", "dev"]);

      await writeFile(path.join(repoDir, "first.ts"), "export const first = 1;\n", "utf8");
      const firstCommit = await tool.execute({
        cwd: repoDir,
        branch: "feat/first-slice",
        type: "feat",
        subject: "add first slice",
      });
      assert.equal(firstCommit.isError, undefined);

      await writeFile(path.join(repoDir, "dirty.ts"), "export const dirty = true;\n", "utf8");
      const dirtyBranchAttempt = await tool.execute({
        cwd: repoDir,
        branch: "feat/second-slice",
        type: "feat",
        subject: "attempt dirty branch from sibling",
      });
      assert.equal(dirtyBranchAttempt.isError, true);
      assert.match(
        dirtyBranchAttempt.content[0]?.text ?? "",
        /Cannot create 'feat\/second-slice' from 'feat\/first-slice' with uncommitted changes/,
      );

      await rm(path.join(repoDir, "dirty.ts"));
      const cleanBranchAttempt = await tool.execute({
        cwd: repoDir,
        branch: "feat/second-slice",
        type: "feat",
        subject: "clean branch from dev",
      });
      assert.equal(cleanBranchAttempt.isError, undefined);
      assert.equal(
        cleanBranchAttempt.content[0]?.text,
        "noop [feat/second-slice] nothing to commit",
      );

      const secondBranchSha = await runGit(repoDir, ["rev-parse", "feat/second-slice"]);
      assert.equal(secondBranchSha, devSha);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });
});
