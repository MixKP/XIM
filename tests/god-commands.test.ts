import assert from "node:assert/strict";
import { access, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AntigravityPluginInstallerStrategy } from "../src/adapters/class/workspace/antigravity-plugin-installer-strategy.js";
import { ClientInstallerRegistry } from "../src/adapters/class/workspace/client-installer-registry.js";
import { McpAndSkillInstallerStrategy } from "../src/adapters/class/workspace/mcp-and-skill-installer-strategy.js";
import { CliProjectScaffolder } from "../src/adapters/class/workspace/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "../src/adapters/class/workspace/scaffold-preset-registry.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import { CliRouter } from "../src/cli/class/cli-router.js";
import { InitCommand } from "../src/cli/class/commands/init-command.js";
import { ScaffoldCommand } from "../src/cli/class/commands/scaffold-command.js";
import type { GitWorkflowConfig } from "../src/domain/model/setup-config.js";
import type { EnvironmentAuditResult } from "../src/domain/model/environment-check.js";
import type { EnvironmentChecker } from "../src/domain/interface/environment-checker.js";
import type { CliPrompter } from "../src/domain/interface/cli-prompter.js";
import type {
  MultiSelectPromptRequest,
  SelectPromptRequest,
  TextPromptRequest,
} from "../src/domain/model/interactive-prompt.js";
import { ScaffoldProjectTool } from "../src/mcp/class/tools/scaffold-project-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

const TEST_WORKFLOW_CONFIG: GitWorkflowConfig = {
  mainBranch: "main",
  devBranch: "dev",
  branchPrefixes: ["feat", "fix", "refactor", "docs", "test", "chore"],
  blockDirectCommitOnProtectedBranches: true,
  useCommitizenCheck: true,
};

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

class FakeCliPrompter implements CliPrompter {
  public readonly isInteractive = true;
  private readonly selectAnswers: string[];
  private readonly multiSelectAnswers: Array<readonly string[]>;
  private readonly textAnswers: string[];

  public constructor(options: {
    readonly selectAnswers?: readonly string[];
    readonly multiSelectAnswers?: readonly (readonly string[])[];
    readonly textAnswers?: readonly string[];
  }) {
    this.selectAnswers = [...(options.selectAnswers ?? [])];
    this.multiSelectAnswers = [...(options.multiSelectAnswers ?? [])];
    this.textAnswers = [...(options.textAnswers ?? [])];
  }

  public select<T extends string>(request: SelectPromptRequest<T>): Promise<T> {
    const scripted = this.selectAnswers.shift();
    const matched =
      scripted !== undefined
        ? request.choices.find((choice) => choice.value === scripted)
        : undefined;
    const fallback = request.choices[request.defaultIndex ?? 0] ?? request.choices[0];
    const resolved = matched ?? fallback;
    if (resolved === undefined) {
      throw new Error(`No choices available for '${request.message}'.`);
    }
    return Promise.resolve(resolved.value);
  }

  public multiSelect<T extends string>(
    request: MultiSelectPromptRequest<T>,
  ): Promise<readonly T[]> {
    const scripted = this.multiSelectAnswers.shift() ?? request.defaultValues ?? [];
    const scriptedSet = new Set<string>(scripted);
    const matched = request.choices
      .filter((choice) => scriptedSet.has(choice.value))
      .map((choice) => choice.value);
    return Promise.resolve(matched);
  }

  public inputText(request: TextPromptRequest): Promise<string> {
    const scripted = this.textAnswers.shift();
    return Promise.resolve(scripted ?? request.defaultValue ?? "");
  }
}

class FakeEnvironmentChecker implements EnvironmentChecker {
  private readonly auditResult: EnvironmentAuditResult;

  public constructor(auditResult: EnvironmentAuditResult) {
    this.auditResult = auditResult;
  }

  public audit(): Promise<EnvironmentAuditResult> {
    return Promise.resolve(this.auditResult);
  }

  public checkBinaries(binaries: readonly string[]): Promise<ReadonlyMap<string, boolean>> {
    return Promise.resolve(new Map(binaries.map((binary) => [binary, true])));
  }
}

void describe("God commands: xim setup pre-flight + wizard & xim create full-stack picker", () => {
  void it("aborts xim setup before writing files when a required package is missing", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-god-setup-missing-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-god-setup-home-"));
    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const missingGitItem = {
        id: "git",
        label: "Git CLI",
        isRequired: true,
        isAvailable: false,
        installHint: "Install Git from https://git-scm.com",
      };
      const checker = new FakeEnvironmentChecker({
        items: [
          {
            id: "node",
            label: "Node.js (>= 22)",
            isRequired: true,
            isAvailable: true,
            versionOrDetail: "v22.13.0",
          },
          missingGitItem,
        ],
        detectedClientTargets: ["cursor"],
        isReadyForSetup: false,
        missingRequiredItems: [missingGitItem],
      });

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        environmentChecker: checker,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([]);
      assert.equal(exitCode, 1);
      assert.equal(
        await fileExists(path.join(tempWorkspace, ".agents", "plugins", "xim", "plugin.json")),
        false,
      );
      assert.equal(await fileExists(path.join(tempWorkspace, ".cursor", "mcp.json")), false);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("runs interactive xim setup wizard after required packages pass", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-god-setup-ok-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-god-setup-ok-home-"));
    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const checker = new FakeEnvironmentChecker({
        items: [
          {
            id: "node",
            label: "Node.js (>= 22)",
            isRequired: true,
            isAvailable: true,
            versionOrDetail: "v22.13.0",
          },
          {
            id: "git",
            label: "Git CLI",
            isRequired: true,
            isAvailable: true,
            versionOrDetail: "git version 2.47.0",
          },
          {
            id: "pnpm",
            label: "pnpm",
            isRequired: false,
            isAvailable: true,
            versionOrDetail: "9.15.0",
          },
        ],
        detectedClientTargets: ["cursor", "windsurf"],
        isReadyForSetup: true,
        missingRequiredItems: [],
      });

      const prompter = new FakeCliPrompter({
        multiSelectAnswers: [["cursor", "windsurf"]],
        selectAnswers: ["project-portable"],
      });

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        environmentChecker: checker,
        prompter,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([]);
      assert.equal(exitCode, 0);

      const cursorMcp = await filesystemPathService.readValidatedJsonObject(
        path.join(tempWorkspace, ".cursor", "mcp.json"),
      );
      const cursorServers = cursorMcp["mcpServers"];
      assert.ok(filesystemPathService.isPlainRecord(cursorServers));
      const cursorXim = cursorServers["xim"];
      assert.ok(filesystemPathService.isPlainRecord(cursorXim));
      assert.equal(cursorXim["command"], "npx");

      assert.equal(
        await fileExists(path.join(tempWorkspace, ".windsurf", "mcp_config.json")),
        true,
      );
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("runs interactive full-stack (Frontend + Backend) picker for bare 'xim create my-app'", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-god-create-interactive-"));
    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempDir);
      const presetRegistry = ScaffoldPresetRegistry.createDefault();
      const createScaffolder = (workflowConfig: GitWorkflowConfig): CliProjectScaffolder =>
        new CliProjectScaffolder(workflowConfig, presetRegistry);

      const prompter = new FakeCliPrompter({
        selectAnswers: ["fullstack", "vue", "nestjs", "monorepo"],
      });

      const router = new CliRouter([new ScaffoldCommand(configLoader, createScaffolder, prompter)]);
      const exitCode = await router.dispatch(["create", "my-shop", "--dry-run", "--cwd", tempDir]);
      assert.equal(exitCode, 0);

      const realWritePrompter = new FakeCliPrompter({
        selectAnswers: ["ts-clean"],
      });
      const realRouter = new CliRouter([
        new ScaffoldCommand(configLoader, createScaffolder, realWritePrompter),
      ]);
      const realExit = await realRouter.dispatch(["create", "clean-lib", "--cwd", tempDir]);
      assert.equal(realExit, 0);
      assert.equal(await fileExists(path.join(tempDir, "clean-lib", "package.json")), true);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("supports one-line fullstack syntax, --frontend/--backend flags, non-TTY catalog, and MCP frontend+backend", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-god-create-cli-"));
    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempDir);
      const presetRegistry = ScaffoldPresetRegistry.createDefault();
      const createScaffolder = (workflowConfig: GitWorkflowConfig): CliProjectScaffolder =>
        new CliProjectScaffolder(workflowConfig, presetRegistry);

      const router = new CliRouter([new ScaffoldCommand(configLoader, createScaffolder)]);

      const missingStackExit = await router.dispatch(["create", "my-app", "--cwd", tempDir]);
      assert.equal(missingStackExit, 1);

      const plusFullStackExit = await router.dispatch([
        "create",
        "shop-app",
        "react+nestjs",
        "--dry-run",
        "--cwd",
        tempDir,
      ]);
      assert.equal(plusFullStackExit, 0);

      const flagFullStackExit = await router.dispatch([
        "create",
        "portal-app",
        "--frontend",
        "vue",
        "--backend",
        "spring-boot",
        "--multi-repo",
        "--dry-run",
        "--cwd",
        tempDir,
      ]);
      assert.equal(flagFullStackExit, 0);

      const mcpTool = new ScaffoldProjectTool(createScaffolder(TEST_WORKFLOW_CONFIG));
      const mcpResponse = await mcpTool.execute({
        projectName: "full-demo",
        parentDir: tempDir,
        frontend: "react",
        backend: "go",
        isDryRun: true,
      });
      assert.equal(mcpResponse.isError, undefined);
      const receipt = mcpResponse.content[0]?.text ?? "";
      assert.match(receipt, /\[monorepo\]/);
      assert.match(receipt, /vite@latest/);
      assert.match(receipt, /go mod init/);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
