import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/class/git/git-cli-gateway.js";
import { gitCommitService } from "../src/domain/class/git/git-commit-service.js";
import type { GitWorkflowConfig } from "../src/domain/model/setup-config.js";
import { CreateCommitTool } from "../src/mcp/class/tools/create-commit-tool.js";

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

  void it("strips duplicate type prefixes and enforces maximum 100-character header length", () => {
    const normalizedScoped = gitCommitService.formatConventionalCommit({
      repoPath: "/tmp/demo",
      type: "feat",
      scope: "auth",
      subject: "feat(auth): add oauth login.",
    });
    assert.equal(normalizedScoped.header, "feat(auth): add oauth login");

    const normalizedPlain = gitCommitService.formatConventionalCommit({
      repoPath: "/tmp/demo",
      type: "fix",
      subject: "FIX: handle null token",
    });
    assert.equal(normalizedPlain.header, "fix: handle null token");

    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp/demo",
          type: "feat",
          scope: "platform",
          subject: "x".repeat(95),
        }),
      /exceeds 100 characters/,
    );
  });

  void it("blocks committing potential secret files while allowing template env examples", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));
      await writeFile(path.join(repoDir, ".env"), "API_KEY=secret\n", "utf8");
      await writeFile(path.join(repoDir, "server.key"), "PRIVATE KEY\n", "utf8");
      await writeFile(path.join(repoDir, "safe.ts"), "export const safe = 1;\n", "utf8");

      const blockedResponse = await tool.execute({
        cwd: repoDir,
        branch: "feat/secret-guard",
        type: "feat",
        subject: "add safe file",
      });
      assert.equal(blockedResponse.isError, true);
      assert.match(blockedResponse.content[0]?.text ?? "", /potential secret file/);
      assert.match(blockedResponse.content[0]?.text ?? "", /\.env/);
      assert.match(blockedResponse.content[0]?.text ?? "", /server\.key/);

      const stagedAfterBlock = await runGit(repoDir, ["diff", "--cached", "--name-only"]);
      assert.equal(stagedAfterBlock.includes(".env"), false);
      assert.equal(stagedAfterBlock.includes("server.key"), false);

      await rm(path.join(repoDir, ".env"));
      await rm(path.join(repoDir, "server.key"));
      await writeFile(path.join(repoDir, ".env.example"), "API_KEY=\n", "utf8");

      const allowedResponse = await tool.execute({
        cwd: repoDir,
        branch: "feat/secret-guard",
        type: "feat",
        subject: "add safe file and env template",
      });
      assert.equal(allowedResponse.isError, undefined);
      assert.match(allowedResponse.content[0]?.text ?? "", /^ok [0-9a-f]+ \[feat\/secret-guard\]/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("recovers cleanly from detached HEAD when explicit branch is provided and errors clearly otherwise", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await runGit(repoDir, ["checkout", "--detach"]);
      await writeFile(path.join(repoDir, "detached.ts"), "export const detached = true;\n", "utf8");
      const tool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG));

      const missingBranchResponse = await tool.execute({
        cwd: repoDir,
        type: "feat",
        subject: "commit without branch on detached head",
      });
      assert.equal(missingBranchResponse.isError, true);
      assert.match(missingBranchResponse.content[0]?.text ?? "", /detached HEAD/i);

      const recoveredResponse = await tool.execute({
        cwd: repoDir,
        branch: "feat/from-detached",
        type: "feat",
        subject: "recover from detached head",
      });
      assert.equal(recoveredResponse.isError, undefined);
      assert.match(
        recoveredResponse.content[0]?.text ?? "",
        /^ok [0-9a-f]+ \[feat\/from-detached\]/,
      );
      const activeBranch = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(activeBranch, "feat/from-detached");
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("classifies Phase 5 IEEE maintenance categories, SemVer bump impacts, and natural-language maintenance intents", () => {
    const decisionRows = [
      { type: "fix", maintenanceCategory: "corrective", semverImpact: "patch", branch: "fix" },
      { type: "build", maintenanceCategory: "adaptive", semverImpact: "patch", branch: "build" },
      { type: "ci", maintenanceCategory: "adaptive", semverImpact: "none", branch: "ci" },
      { type: "chore", maintenanceCategory: "adaptive", semverImpact: "none", branch: "chore" },
      { type: "feat", maintenanceCategory: "perfective", semverImpact: "minor", branch: "feat" },
      { type: "perf", maintenanceCategory: "perfective", semverImpact: "patch", branch: "perf" },
      {
        type: "refactor",
        maintenanceCategory: "preventive",
        semverImpact: "none",
        branch: "refactor",
      },
      { type: "test", maintenanceCategory: "preventive", semverImpact: "none", branch: "test" },
      { type: "docs", maintenanceCategory: "preventive", semverImpact: "none", branch: "docs" },
      {
        type: "style",
        maintenanceCategory: "preventive",
        semverImpact: "none",
        branch: "refactor",
      },
    ] as const;

    for (const row of decisionRows) {
      const classified = gitCommitService.classifyMaintenanceAndSemver({ type: row.type });
      assert.equal(classified.maintenanceCategory, row.maintenanceCategory);
      assert.equal(classified.semverImpact, row.semverImpact);
      assert.equal(classified.recommendedBranchPrefix, row.branch);
      assert.equal(classified.requiresHumanReleaseApproval, false);
    }

    const breakingByFlag = gitCommitService.classifyMaintenanceAndSemver({
      type: "feat",
      isBreaking: true,
    });
    assert.equal(breakingByFlag.semverImpact, "major");
    assert.equal(breakingByFlag.requiresHumanReleaseApproval, true);

    const breakingByFooter = gitCommitService.classifyMaintenanceAndSemver({
      type: "fix",
      footer: "BREAKING CHANGE: drop legacy v1 token format",
    });
    assert.equal(breakingByFooter.maintenanceCategory, "corrective");
    assert.equal(breakingByFooter.semverImpact, "major");
    assert.equal(breakingByFooter.requiresHumanReleaseApproval, true);

    assert.equal(
      gitCommitService.parseHumanCommitInput(["crash when config file is empty"]).type,
      "fix",
    );
    assert.equal(
      gitCommitService.parseHumanCommitInput(["upgrade typescript and eslint dependencies"]).type,
      "build",
    );
    assert.equal(
      gitCommitService.parseHumanCommitInput(["pipeline cache node modules in github workflow"])
        .type,
      "ci",
    );
    assert.equal(
      gitCommitService.parseHumanCommitInput(["optimize frontmatter parser lookup speed"]).type,
      "perf",
    );
    assert.equal(
      gitCommitService.parseHumanCommitInput(["cleanup duplicate helper branches"]).type,
      "refactor",
    );
  });
});
