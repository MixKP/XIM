import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/git/git-cli.gateway.js";
import { GitDiffVerifier } from "../src/adapters/git/git-diff.verifier.js";
import type { GitWorkflowConfig } from "../src/domain/setup/config.js";
import { CreateCommitTool } from "../src/mcp/tools/create-commit.tool.js";
import { VerifyChangesTool } from "../src/mcp/tools/verify-changes.tool.js";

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
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "xim-verify-test-"));
  await runGit(repoDir, ["init", "-b", "main"]);
  await runGit(repoDir, ["config", "user.name", "Xim Test"]);
  await runGit(repoDir, ["config", "user.email", "xim@example.com"]);
  await mkdir(path.join(repoDir, "src", "cli"), { recursive: true });
  await writeFile(path.join(repoDir, "src", "clean.ts"), "export const count = 1;\n", "utf8");
  await runGit(repoDir, ["add", "-A"]);
  await runGit(repoDir, ["commit", "-m", "chore: initial commit"]);
  await runGit(repoDir, ["switch", "-c", "dev"]);
  return repoDir;
}

void describe("VerifyChangesTool (xim_verify_changes)", () => {
  void it("returns clean receipt for idiomatic TypeScript changes", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await writeFile(
        path.join(repoDir, "src", "order-policy.ts"),
        "export interface OrderPolicy {\n  readonly isEligible: boolean;\n}\n",
        "utf8",
      );

      const tool = new VerifyChangesTool(new GitDiffVerifier());
      const response = await tool.execute({ cwd: repoDir });
      assert.equal(response.isError, undefined);
      assert.match(response.content[0]?.text ?? "", /^ok verified 1 file \(0 violations\)$/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("detects banned filenames, secret files, conflict markers, suppressions, I-interfaces, unsafe casts, and CLI adapter imports with line numbers", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const commentSlash = `${"/"}${"/"}`;
      const tsIgnoreDirective = `${commentSlash} ${"@"}ts-ignore`;
      const eslintDisableDirective = `${commentSlash} eslint-${"disable"}-next-line`;
      const unsafeCastSnippet = `const parsed = input ${"as"} UserRecord;`;

      await writeFile(path.join(repoDir, "src", "utils.ts"), "export const value = 1;\n", "utf8");
      await writeFile(path.join(repoDir, ".env"), "SECRET=123\n", "utf8");
      await writeFile(
        path.join(repoDir, "src", "cli", "bad.command.ts"),
        [
          'import { bad } from "../adapters/bad.js";',
          "export interface IUserService {",
          "  readonly id: string;",
          "}",
          "export function run(input: unknown): void {",
          `  ${tsIgnoreDirective}`,
          `  ${eslintDisableDirective}`,
          `  ${unsafeCastSnippet}`,
          "  void bad;",
          "  void parsed;",
          "}",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(repoDir, "src", "clean.ts"),
        ["export const count = 1;", "<<<<<<< HEAD", "export const conflict = 2;"].join("\n"),
        "utf8",
      );

      const verifier = new GitDiffVerifier();
      const tool = new VerifyChangesTool(verifier);
      const response = await tool.execute({ cwd: repoDir });
      const text = response.content[0]?.text ?? "";

      assert.equal(response.isError, true);
      assert.match(text, /\(banned-filename\) src\/utils\.ts/);
      assert.match(text, /\(secret-file\) \.env/);
      assert.match(text, /\(conflict-marker\) src\/clean\.ts:2/);
      assert.match(text, /\(cli-adapter-import\) src\/cli\/bad\.command\.ts:1/);
      assert.match(text, /\(i-prefixed-interface\) src\/cli\/bad\.command\.ts:2/);
      assert.match(text, /\(lint-or-type-suppression\) src\/cli\/bad\.command\.ts:6/);
      assert.match(text, /\(lint-or-type-suppression\) src\/cli\/bad\.command\.ts:7/);
      assert.match(text, /\(unsafe-any-or-assertion\) src\/cli\/bad\.command\.ts:8/);

      const commitTool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG), verifier);
      const blockedCommit = await commitTool.execute({
        cwd: repoDir,
        branch: "feat/blocked-slop",
        type: "feat",
        subject: "attempt commit with slop",
        shouldVerifyChanges: true,
      });
      assert.equal(blockedCommit.isError, true);
      assert.match(blockedCommit.content[0]?.text ?? "", /violations detected/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });
});
