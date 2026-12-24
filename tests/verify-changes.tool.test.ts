import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/class/git/git-cli-gateway.js";
import { GitDiffVerifier } from "../src/adapters/class/git/git-diff-verifier.js";
import type { GitWorkflowConfig } from "../src/domain/model/setup-config.js";
import { CreateCommitTool } from "../src/mcp/class/tools/create-commit-tool.js";
import { VerifyChangesTool } from "../src/mcp/class/tools/verify-changes-tool.js";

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

  void it("detects hexagonal boundary violations across Core Domain, Inbound CLI/MCP, and Outbound Adapters", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await mkdir(path.join(repoDir, "src", "domain", "orders"), { recursive: true });
      await mkdir(path.join(repoDir, "src", "mcp", "tools"), { recursive: true });
      await mkdir(path.join(repoDir, "src", "adapters", "orders"), { recursive: true });

      await writeFile(
        path.join(repoDir, "src", "domain", "orders", "bad-domain.ts"),
        [
          'import { readFile } from "node:fs/promises";',
          'import { repo } from "../../adapters/orders/repo.js";',
          "export const leaked = [readFile, repo];",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(repoDir, "src", "cli", "leak-mcp.command.ts"),
        ['import { tool } from "../mcp/tools/demo.tool.js";', "export const leaked = tool;"].join(
          "\n",
        ),
        "utf8",
      );
      await writeFile(
        path.join(repoDir, "src", "mcp", "tools", "bad-mcp.tool.ts"),
        [
          'import { adapter } from "../../adapters/orders/repo.js";',
          'import { cli } from "../../cli/cli-router.js";',
          "export const leaked = [adapter, cli];",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(repoDir, "src", "adapters", "orders", "bad-adapter.ts"),
        [
          'import { cli } from "../../cli/cli-router.js";',
          'import { mcp } from "../../mcp/xim-mcp.server.js";',
          "export const leaked = [cli, mcp];",
        ].join("\n"),
        "utf8",
      );

      const tool = new VerifyChangesTool(new GitDiffVerifier());
      const response = await tool.execute({ cwd: repoDir });
      const text = response.content[0]?.text ?? "";

      assert.equal(response.isError, true);
      assert.match(text, /\(hexagonal-boundary-violation\) src\/domain\/orders\/bad-domain\.ts:1/);
      assert.match(text, /\(hexagonal-boundary-violation\) src\/domain\/orders\/bad-domain\.ts:2/);
      assert.match(text, /\(hexagonal-boundary-violation\) src\/cli\/leak-mcp\.command\.ts:1/);
      assert.match(text, /\(hexagonal-boundary-violation\) src\/mcp\/tools\/bad-mcp\.tool\.ts:1/);
      assert.match(text, /\(hexagonal-boundary-violation\) src\/mcp\/tools\/bad-mcp\.tool\.ts:2/);
      assert.match(
        text,
        /\(hexagonal-boundary-violation\) src\/adapters\/orders\/bad-adapter\.ts:1/,
      );
      assert.match(
        text,
        /\(hexagonal-boundary-violation\) src\/adapters\/orders\/bad-adapter\.ts:2/,
      );
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("detects Phase 3 OWASP secrets, dangerous execution, and BVA complexity metrics (file length, parameter count, nesting depth)", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const fakeAwsKey = `AKIA${"1234567890ABCDEF"}`;
      const fakePemHeader = `-----BEGIN ${"RSA PRIVATE KEY-----"}`;
      const fakeGhPat = `ghp_${"A".repeat(36)}`;
      const evalSnippet = `${"ev"}al("1 + 1");`;
      const newFnSnippet = `${"new"} Function("return 1")();`;
      const shellOptionSnippet = `const opts = { ${"shell"}: true };`;
      const interpExecSnippet = `${"ex"}ec(\`ls \${targetDir}\`);`;

      await writeFile(
        path.join(repoDir, "src", "insecure-secrets.ts"),
        [
          `export const awsKey = "${fakeAwsKey}";`,
          `export const pem = "${fakePemHeader}";`,
          `export const token = "${fakeGhPat}";`,
        ].join("\n"),
        "utf8",
      );

      await writeFile(
        path.join(repoDir, "src", "dangerous-exec.ts"),
        [
          'const targetDir = ".";',
          evalSnippet,
          newFnSnippet,
          shellOptionSnippet,
          interpExecSnippet,
          "void opts;",
        ].join("\n"),
        "utf8",
      );

      await writeFile(
        path.join(repoDir, "src", "safe-regex-exec.ts"),
        [
          "const ID_PATTERN = /^id-(\\d+)$/;",
          "export const parseId = (raw: string): string | null => {",
          "  const match = ID_PATTERN.exec(raw);",
          "  return match?.[1] ?? null;",
          "};",
        ].join("\n"),
        "utf8",
      );

      const exact650Lines = Array.from(
        { length: 650 },
        (_, index) => `export const a${index} = ${index};`,
      ).join("\n");
      const over651Lines = Array.from(
        { length: 651 },
        (_, index) => `export const b${index} = ${index};`,
      ).join("\n");
      await writeFile(path.join(repoDir, "src", "at-limit.ts"), exact650Lines, "utf8");
      await writeFile(path.join(repoDir, "src", "over-limit.ts"), over651Lines, "utf8");

      await writeFile(
        path.join(repoDir, "src", "params-bva.ts"),
        [
          "export const okFiveParams = (a: number, b: number, c: number, d: number, e: number): number => {",
          "  const sum = computeSixArgs(a, b, c, d, e, 1);",
          "  return sum;",
          "};",
          "export const badSixParams = (a: number, b: number, c: number, d: number, e: number, f: number): number => {",
          "  return a + b + c + d + e + f;",
          "};",
          "const computeSixArgs = (a: number, b: number, c: number, d: number, e: number): number => a + b + c + d + e;",
        ].join("\n"),
        "utf8",
      );

      await writeFile(
        path.join(repoDir, "src", "nesting-bva.ts"),
        [
          "export const okFourLevels = (items: readonly number[]): number => {",
          "  let total = 0;",
          "  if (items.length > 0) {",
          "    for (const item of items) {",
          "      if (item > 0) {",
          "        while (total < item) {",
          "          const record = { nested: { value: item } };",
          "          total += record.nested.value;",
          "        }",
          "      } else if (item < 0) {",
          "        total -= item;",
          "      }",
          "    }",
          "  }",
          "  return total;",
          "};",
          "export const badFiveLevels = (items: readonly number[]): number => {",
          "  let total = 0;",
          "  if (items.length > 0) {",
          "    for (const item of items) {",
          "      if (item > 0) {",
          "        while (total < item) {",
          "          if (item > 10) {",
          "            total += item;",
          "          }",
          "        }",
          "      }",
          "    }",
          "  }",
          "  return total;",
          "};",
        ].join("\n"),
        "utf8",
      );

      const verifier = new GitDiffVerifier();
      const tool = new VerifyChangesTool(verifier);
      const response = await tool.execute({ cwd: repoDir });
      const text = response.content[0]?.text ?? "";

      assert.equal(response.isError, true);
      assert.match(text, /\(hardcoded-secret\) src\/insecure-secrets\.ts:1/);
      assert.match(text, /\(hardcoded-secret\) src\/insecure-secrets\.ts:2/);
      assert.match(text, /\(hardcoded-secret\) src\/insecure-secrets\.ts:3/);
      assert.match(text, /\(dangerous-code-execution\) src\/dangerous-exec\.ts:2/);
      assert.match(text, /\(dangerous-code-execution\) src\/dangerous-exec\.ts:3/);
      assert.match(text, /\(dangerous-code-execution\) src\/dangerous-exec\.ts:4/);
      assert.match(text, /\(dangerous-code-execution\) src\/dangerous-exec\.ts:5/);
      assert.equal(text.includes("src/safe-regex-exec.ts"), false);

      assert.equal(text.includes("src/at-limit.ts"), false);
      assert.match(text, /\(excessive-file-length\) src\/over-limit\.ts/);
      assert.match(text, /\(excessive-parameter-count\) src\/params-bva\.ts:5/);
      assert.equal(text.includes("src/params-bva.ts:1"), false);
      assert.equal(text.includes("src/params-bva.ts:2"), false);
      assert.match(text, /\(deep-nesting-complexity\) src\/nesting-bva\.ts:23/);
      assert.equal(text.includes("src/nesting-bva.ts:6"), false);

      const commitTool = new CreateCommitTool(new GitCliGateway(TEST_WORKFLOW_CONFIG), verifier);
      const blockedCommit = await commitTool.execute({
        cwd: repoDir,
        branch: "feat/blocked-secret",
        type: "feat",
        subject: "attempt commit with secret",
        shouldVerifyChanges: true,
      });
      assert.equal(blockedCommit.isError, true);
      assert.match(blockedCommit.content[0]?.text ?? "", /hardcoded-secret/);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("enforces real markdownlint rules and rejects markdownlint-disable suppressions on changed Markdown files", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      await mkdir(path.join(repoDir, "docs"), { recursive: true });
      const disableDirective = `<!-- markdownlint-${"disable"} MD040 -->`;
      const proseMention = `Never add \`<!-- markdownlint-${"disable"} -->\` in documentation.`;
      await writeFile(
        path.join(repoDir, "docs", "bad-guide.md"),
        [
          "# Service Guide",
          "",
          proseMention,
          "",
          "### Skipped Level",
          "",
          disableDirective,
          "",
          "```",
          "const port = 3000;",
          "```",
          "",
        ].join("\n"),
        "utf8",
      );

      const tool = new VerifyChangesTool(new GitDiffVerifier());
      const response = await tool.execute({ cwd: repoDir });
      const text = response.content[0]?.text ?? "";

      assert.equal(response.isError, true);
      assert.match(text, /\(markdown-lint\) docs\/bad-guide\.md:5:.*MD001/);
      assert.match(text, /\(markdown-lint\) docs\/bad-guide\.md:9:.*MD040/);
      assert.match(text, /\(lint-or-type-suppression\) docs\/bad-guide\.md:7:/);
      assert.equal(text.includes("docs/bad-guide.md:3:"), false);
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });
});
