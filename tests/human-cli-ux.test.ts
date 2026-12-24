import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitCliGateway } from "../src/adapters/class/git/git-cli-gateway.js";
import { GitDiffVerifier } from "../src/adapters/class/git/git-diff-verifier.js";
import { AntigravityPluginInstallerStrategy } from "../src/adapters/class/workspace/antigravity-plugin-installer-strategy.js";
import { ClientInstallerRegistry } from "../src/adapters/class/workspace/client-installer-registry.js";
import { McpAndSkillInstallerStrategy } from "../src/adapters/class/workspace/mcp-and-skill-installer-strategy.js";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { CliProjectScaffolder } from "../src/adapters/class/workspace/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "../src/adapters/class/workspace/scaffold-preset-registry.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import { CliRouter } from "../src/cli/class/cli-router.js";
import { CommitCommand } from "../src/cli/class/commands/commit-command.js";
import { DoctorCommand } from "../src/cli/class/commands/doctor-command.js";
import { GetCommand } from "../src/cli/class/commands/get-command.js";
import { InitCommand } from "../src/cli/class/commands/init-command.js";
import { ListCommand } from "../src/cli/class/commands/list-command.js";
import { MergeCommand } from "../src/cli/class/commands/merge-command.js";
import { RecommendCommand } from "../src/cli/class/commands/recommend-command.js";
import { ScaffoldCommand } from "../src/cli/class/commands/scaffold-command.js";
import { VerifyCommand } from "../src/cli/class/commands/verify-command.js";
import { WorktreeCommand } from "../src/cli/class/commands/worktree-command.js";
import type { GitWorkflowConfig, XimConfig } from "../src/domain/model/setup-config.js";
import { XIM_VERSION } from "../src/domain/model/version.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const execFileAsync = promisify(execFile);

async function pathIsReadable(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function runGit(cwd: string, args: readonly string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", [...args], { cwd });
  return stdout.trim();
}

async function createTempRepoWithMainAndDev(): Promise<string> {
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "xim-human-cli-repo-"));
  await runGit(repoDir, ["init", "-b", "main"]);
  await runGit(repoDir, ["config", "user.name", "Xim Test"]);
  await runGit(repoDir, ["config", "user.email", "xim@example.com"]);
  await writeFile(path.join(repoDir, "README.md"), "# demo\n", "utf8");
  await runGit(repoDir, ["add", "-A"]);
  await runGit(repoDir, ["commit", "-m", "chore: initial commit"]);
  await runGit(repoDir, ["switch", "-c", "dev"]);
  return repoDir;
}

function createTestCommands(
  workspaceRoot: string,
  homeDir: string,
): readonly [
  InitCommand,
  ScaffoldCommand,
  RecommendCommand,
  ListCommand,
  GetCommand,
  VerifyCommand,
  CommitCommand,
  MergeCommand,
  WorktreeCommand,
  DoctorCommand,
] {
  const configLoader = new JsonConfigLoader(PACKAGE_ROOT, homeDir);
  const stackDetector = new ManifestProjectStackDetector();
  const installerRegistry = new ClientInstallerRegistry([
    new McpAndSkillInstallerStrategy(),
    new AntigravityPluginInstallerStrategy(),
  ]);
  const presetRegistry = ScaffoldPresetRegistry.createDefault();
  const createRepo = (config: XimConfig): MarkdownKnowledgeRepository =>
    new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);
  const createGitGateway = (workflowConfig: GitWorkflowConfig): GitCliGateway =>
    new GitCliGateway(workflowConfig);
  const createScaffolder = (workflowConfig: GitWorkflowConfig): CliProjectScaffolder =>
    new CliProjectScaffolder(workflowConfig, presetRegistry);
  const verifier = new GitDiffVerifier();

  return [
    new InitCommand({
      packageRoot: PACKAGE_ROOT,
      configLoader,
      installerRegistry,
      workspaceRoot,
      homeDir,
    }),
    new ScaffoldCommand(configLoader, createScaffolder),
    new RecommendCommand(configLoader, createRepo, stackDetector),
    new ListCommand(configLoader, createRepo),
    new GetCommand(configLoader, createRepo),
    new VerifyCommand(verifier),
    new CommitCommand(configLoader, createGitGateway),
    new MergeCommand(configLoader, createGitGateway),
    new WorktreeCommand(configLoader, createGitGateway),
    new DoctorCommand(configLoader, createRepo, stackDetector),
  ];
}

void describe("Human-friendly CLI commands, shorthands, and xim help", () => {
  void it("supports xim create <name> [stack], default ts-clean, and legacy scaffold flags", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-human-create-"));
    try {
      const router = new CliRouter(createTestCommands(tempDir, tempDir));

      const reactDryRun = await router.dispatch([
        "create",
        "demo-web",
        "react",
        "--dry-run",
        "--cwd",
        tempDir,
      ]);
      assert.equal(reactDryRun, 0);

      const nestDryRun = await router.dispatch([
        "new",
        "demo-api",
        "nestjs",
        "--dry-run",
        "--cwd",
        tempDir,
      ]);
      assert.equal(nestDryRun, 0);

      const defaultClean = await router.dispatch(["create", "demo-clean", "ts", "--cwd", tempDir]);
      assert.equal(defaultClean, 0);
      assert.equal(await pathIsReadable(path.join(tempDir, "demo-clean", "package.json")), true);

      const legacyScaffold = await router.dispatch([
        "scaffold",
        "--name",
        "legacy-app",
        "--preset",
        "ts-clean",
        "--dry-run",
        "--cwd",
        tempDir,
      ]);
      assert.equal(legacyScaffold, 0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("supports xim setup claude --portable and xim read short guide aliases", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-human-setup-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-human-home-"));
    try {
      const router = new CliRouter(createTestCommands(tempWorkspace, tempHome));

      const setupCode = await router.dispatch(["setup", "claude", "--portable"]);
      assert.equal(setupCode, 0);

      const claudeMcp = await filesystemPathService.readValidatedJsonObject(
        path.join(tempWorkspace, ".mcp.json"),
      );
      const servers = claudeMcp["mcpServers"];
      assert.ok(filesystemPathService.isPlainRecord(servers));
      const ximEntry = servers["xim"];
      assert.ok(filesystemPathService.isPlainRecord(ximEntry));
      assert.equal(ximEntry["command"], "npx");

      const readTsCode = await router.dispatch(["read", "typescript"]);
      assert.equal(readTsCode, 0);

      const repository = new MarkdownKnowledgeRepository([path.join(PACKAGE_ROOT, "knowledge")]);
      const getTool = new GetKnowledgeTool(repository);
      const aliasResponse = await getTool.execute({ slugs: ["typescript", "naming"] });
      assert.equal(aliasResponse.isError, undefined);
      assert.match(aliasResponse.content[0]?.text ?? "", /typescript-best-practices/);
      assert.match(aliasResponse.content[0]?.text ?? "", /naming-conventions/);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("supports natural human commit/save, check, and ship/merge positional syntax", async () => {
    const repoDir = await createTempRepoWithMainAndDev();
    try {
      const router = new CliRouter(createTestCommands(repoDir, repoDir));

      await writeFile(path.join(repoDir, "profile.ts"), "export const profile = true;\n", "utf8");
      assert.equal(await router.dispatch(["check", "--cwd", repoDir]), 0);

      assert.equal(
        await router.dispatch(["save", "add user profile", "-b", "feat/profile", "--cwd", repoDir]),
        0,
      );
      const firstSubject = await runGit(repoDir, ["log", "-1", "--pretty=%s"]);
      assert.equal(firstSubject, "feat: add user profile");

      await writeFile(path.join(repoDir, "auth.ts"), "export const auth = true;\n", "utf8");
      assert.equal(
        await router.dispatch(["commit", "fix(auth): handle expired session", "--cwd", repoDir]),
        0,
      );
      const secondSubject = await runGit(repoDir, ["log", "-1", "--pretty=%s"]);
      assert.equal(secondSubject, "fix(auth): handle expired session");

      await writeFile(path.join(repoDir, "GUIDE.md"), "# Guide\n", "utf8");
      assert.equal(
        await router.dispatch(["commit", "docs", "update quickstart guide", "--cwd", repoDir]),
        0,
      );
      const thirdSubject = await runGit(repoDir, ["log", "-1", "--pretty=%s"]);
      assert.equal(thirdSubject, "docs: update quickstart guide");

      assert.equal(await router.dispatch(["ship", "feat/profile", "-d", "--cwd", repoDir]), 0);
      const currentBranch = await runGit(repoDir, ["symbolic-ref", "--short", "HEAD"]);
      assert.equal(currentBranch, "dev");

      const devFile = await readFile(path.join(repoDir, "profile.ts"), "utf8");
      assert.match(devFile, /profile = true/);

      const wtParent = await mkdtemp(path.join(os.tmpdir(), "xim-human-wt-"));
      try {
        const wtDir = path.join(wtParent, "quick-slice");
        assert.equal(
          await router.dispatch(["worktree", "feat/quick-slice", wtDir, "--cwd", repoDir]),
          0,
        );
        await writeFile(path.join(wtDir, "quick.ts"), "export const quick = 1;\n", "utf8");
        assert.equal(await router.dispatch(["save", "add quick slice", "--cwd", wtDir]), 0);
        assert.equal(await router.dispatch(["ship", "feat/quick-slice", "-d", "--cwd", wtDir]), 0);
      } finally {
        await rm(wtParent, { recursive: true, force: true });
      }
    } finally {
      await rm(repoDir, { recursive: true, force: true });
    }
  });

  void it("prints version, categorized overview, per-command --help, and typo suggestions cleanly", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-human-help-"));
    try {
      const stdoutChunks: string[] = [];
      const stderrChunks: string[] = [];
      const router = new CliRouter(createTestCommands(tempDir, tempDir), {
        stdout: (text: string): void => {
          stdoutChunks.push(text);
        },
        stderr: (text: string): void => {
          stderrChunks.push(text);
        },
      });

      assert.equal(await router.dispatch(["--version"]), 0);
      assert.equal(await router.dispatch(["-v"]), 0);
      assert.equal(await router.dispatch(["help"]), 0);
      assert.equal(await router.dispatch(["help", "create"]), 0);
      assert.equal(await router.dispatch(["help", "scaffold"]), 0);
      assert.equal(await router.dispatch(["create", "--help"]), 0);
      assert.equal(await router.dispatch(["creat"]), 1);

      const combinedStdout = stdoutChunks.join("\n");
      const combinedStderr = stderrChunks.join("\n");

      assert.match(combinedStdout, new RegExp(`xim v${XIM_VERSION}`));
      assert.match(combinedStdout, /Quick Start & Projects:/);
      assert.match(combinedStdout, /Guides & Architecture:/);
      assert.match(combinedStdout, /Code Check & Git Flow:/);
      assert.match(combinedStdout, /xim create my-app react/);
      assert.match(combinedStderr, /Did you mean 'xim create'\?/);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
