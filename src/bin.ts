#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import { HttpArchitectureStudioLauncher } from "./adapters/architecture/http-architecture-studio.adapter.js";
import { WorkspaceArchitectureRepository } from "./adapters/architecture/workspace-architecture.repository.js";
import { GitCliGateway } from "./adapters/git/git-cli.adapter.js";
import { GitDiffVerifier } from "./adapters/git/git-diff-verification.adapter.js";
import { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin-installer.adapter.js";
import { ClientInstallerRegistry } from "./adapters/installers/client-installer-registry.service.js";
import { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill-installer.adapter.js";
import { ManifestProjectStackDetector } from "./adapters/knowledge/manifest-project-stack.adapter.js";
import { MarkdownKnowledgeRepository } from "./adapters/knowledge/markdown-knowledge.repository.js";
import { CliProjectScaffolder } from "./adapters/scaffolders/cli-project-scaffold.adapter.js";
import { createDefaultScaffoldPresetRegistry } from "./adapters/scaffolders/scaffold-preset-registry.service.js";
import { JsonConfigLoader } from "./adapters/system/json-config.repository.js";
import { ReadlineCliPrompter } from "./adapters/system/readline-prompt.adapter.js";
import { SystemEnvironmentChecker } from "./adapters/system/system-environment.adapter.js";
import { CliRouter } from "./cli/cli.router.js";
import { ArchCommand } from "./cli/commands/arch.command.js";
import { CommitCommand } from "./cli/commands/commit.command.js";
import { DoctorCommand } from "./cli/commands/doctor.command.js";
import { GetCommand } from "./cli/commands/get.command.js";
import { InitCommand } from "./cli/commands/init.command.js";
import { ListCommand } from "./cli/commands/list.command.js";
import { McpCommand } from "./cli/commands/mcp.command.js";
import { MergeCommand } from "./cli/commands/merge.command.js";
import { RecommendCommand } from "./cli/commands/recommend.command.js";
import { ScaffoldCommand } from "./cli/commands/scaffold.command.js";
import { VerifyCommand } from "./cli/commands/verify.command.js";
import { WorktreeCommand } from "./cli/commands/worktree.command.js";
import type {
  GitWorkflowConfig,
  McpServerStarter,
  XimConfig,
} from "./domain/setup/setup-config.model.js";
import { CreateCommitTool } from "./mcp/tools/create-commit.tool.js";
import { DesignArchitectureTool } from "./mcp/tools/design-architecture.tool.js";
import { DoctorTool } from "./mcp/tools/doctor.tool.js";
import { GetKnowledgeTool } from "./mcp/tools/get-knowledge.tool.js";
import { ListKnowledgeTool } from "./mcp/tools/list-knowledge.tool.js";
import { MergeBranchTool } from "./mcp/tools/merge-branch.tool.js";
import { PrepareWorktreeTool } from "./mcp/tools/prepare-worktree.tool.js";
import { ReadArchitectureTool } from "./mcp/tools/read-architecture.tool.js";
import { RecommendPatternTool } from "./mcp/tools/recommend-pattern.tool.js";
import { ScaffoldProjectTool } from "./mcp/tools/scaffold-project.tool.js";
import { VerifyChangesTool } from "./mcp/tools/verify-changes.tool.js";
import { createXimMcpServer, startStdioMcpServer } from "./mcp/xim-mcp.server.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SCAFFOLD_PRESET_REGISTRY = createDefaultScaffoldPresetRegistry();

const createKnowledgeRepository = (config: XimConfig): MarkdownKnowledgeRepository =>
  new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);

const createGitGateway = (workflowConfig: GitWorkflowConfig): GitCliGateway =>
  new GitCliGateway(workflowConfig);

const createProjectScaffolder = (workflowConfig: GitWorkflowConfig): CliProjectScaffolder =>
  new CliProjectScaffolder(workflowConfig, SCAFFOLD_PRESET_REGISTRY);

const runCli = async (): Promise<void> => {
  const configLoader = new JsonConfigLoader(PACKAGE_ROOT);
  const stackDetector = new ManifestProjectStackDetector();
  const installerRegistry = new ClientInstallerRegistry([
    new McpAndSkillInstallerStrategy(),
    new AntigravityPluginInstallerStrategy(),
  ]);
  const changeVerifier = new GitDiffVerifier();
  const environmentChecker = new SystemEnvironmentChecker();
  const prompter = new ReadlineCliPrompter();
  const architectureRepository = new WorkspaceArchitectureRepository();
  const architectureStudioLauncher = new HttpArchitectureStudioLauncher(architectureRepository);

  const startMcpServer: McpServerStarter = async (configPath?: string): Promise<void> => {
    const { config } = await configLoader.load(configPath);
    const repository = createKnowledgeRepository(config);
    const gitGateway = createGitGateway(config.gitWorkflow);
    const tools = [
      new ListKnowledgeTool(repository),
      new GetKnowledgeTool(repository),
      new RecommendPatternTool(repository, stackDetector),
      new DoctorTool(configLoader, createKnowledgeRepository, stackDetector),
      new CreateCommitTool(gitGateway, changeVerifier),
      new MergeBranchTool(gitGateway),
      new PrepareWorktreeTool(gitGateway),
      new VerifyChangesTool(changeVerifier),
      new DesignArchitectureTool(architectureRepository, architectureStudioLauncher),
      new ReadArchitectureTool(architectureRepository),
      new ScaffoldProjectTool(createProjectScaffolder(config.gitWorkflow)),
    ];
    const server = createXimMcpServer(config, tools, { repository });
    await startStdioMcpServer(server);
  };

  const router = new CliRouter([
    new InitCommand({
      packageRoot: PACKAGE_ROOT,
      homeDir: os.homedir(),
      configLoader,
      installerRegistry,
      environmentChecker,
      prompter,
    }),
    new McpCommand(startMcpServer),
    new ScaffoldCommand(configLoader, createProjectScaffolder, prompter),
    new ArchCommand(architectureRepository, architectureStudioLauncher),
    new RecommendCommand(configLoader, createKnowledgeRepository, stackDetector),
    new VerifyCommand(changeVerifier),
    new CommitCommand(configLoader, createGitGateway),
    new MergeCommand(configLoader, createGitGateway),
    new WorktreeCommand(configLoader, createGitGateway),
    new ListCommand(configLoader, createKnowledgeRepository),
    new GetCommand(configLoader, createKnowledgeRepository),
    new DoctorCommand(configLoader, createKnowledgeRepository, stackDetector),
  ]);

  const exitCode = await router.dispatch(process.argv.slice(2));
  if (exitCode !== 0) {
    process.exitCode = exitCode;
  }
};

runCli().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`xim error: ${message}\n`);
  process.exitCode = 1;
});
