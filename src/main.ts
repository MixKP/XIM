#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import type {
  GitWorkflowConfig,
  McpServerStarter,
  XimConfig,
} from "./domain/model/setup-config.js";
import { HttpArchitectureStudioLauncher } from "./adapters/class/architecture/http-architecture-studio-launcher.js";
import { WorkspaceArchitectureRepository } from "./adapters/repository/workspace-architecture-repository.js";
import { GitCliGateway } from "./adapters/class/git/git-cli-gateway.js";
import { GitDiffVerifier } from "./adapters/class/git/git-diff-verifier.js";
import { FilesystemCodeScanner } from "./adapters/class/scan/filesystem-code-scanner.js";
import { AntigravityPluginInstallerStrategy } from "./adapters/class/workspace/antigravity-plugin-installer-strategy.js";
import { ClientInstallerRegistry } from "./adapters/class/workspace/client-installer-registry.js";
import { McpAndSkillInstallerStrategy } from "./adapters/class/workspace/mcp-and-skill-installer-strategy.js";
import { ManifestProjectStackDetector } from "./adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "./adapters/repository/markdown-knowledge-repository.js";
import { CliProjectScaffolder } from "./adapters/class/workspace/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "./adapters/class/workspace/scaffold-preset-registry.js";
import { JsonConfigLoader } from "./adapters/repository/json-config-loader.js";
import { ReadlineCliPrompter } from "./adapters/class/foundation/readline-cli-prompter.js";
import { SystemEnvironmentChecker } from "./adapters/class/workspace/system-environment-checker.js";
import { CliRouter } from "./cli/class/cli-router.js";
import { ArchCommand } from "./cli/class/commands/arch-command.js";
import { CommitCommand } from "./cli/class/commands/commit-command.js";
import { DoctorCommand } from "./cli/class/commands/doctor-command.js";
import { GetCommand } from "./cli/class/commands/get-command.js";
import { InitCommand } from "./cli/class/commands/init-command.js";
import { ListCommand } from "./cli/class/commands/list-command.js";
import { McpCommand } from "./cli/class/commands/mcp-command.js";
import { MergeCommand } from "./cli/class/commands/merge-command.js";
import { RecommendCommand } from "./cli/class/commands/recommend-command.js";
import { ScaffoldCommand } from "./cli/class/commands/scaffold-command.js";
import { ScanCommand } from "./cli/class/commands/scan-command.js";
import { VerifyCommand } from "./cli/class/commands/verify-command.js";
import { WorktreeCommand } from "./cli/class/commands/worktree-command.js";
import { diagnosticErrorService } from "./domain/class/foundation/diagnostic-error-service.js";
import { CreateCommitTool } from "./mcp/class/tools/create-commit-tool.js";
import { DesignArchitectureTool } from "./mcp/class/tools/design-architecture-tool.js";
import { DoctorTool } from "./mcp/class/tools/doctor-tool.js";
import { GetKnowledgeTool } from "./mcp/class/tools/get-knowledge-tool.js";
import { ListKnowledgeTool } from "./mcp/class/tools/list-knowledge-tool.js";
import { MergeBranchTool } from "./mcp/class/tools/merge-branch-tool.js";
import { PrepareWorktreeTool } from "./mcp/class/tools/prepare-worktree-tool.js";
import { ReadArchitectureTool } from "./mcp/class/tools/read-architecture-tool.js";
import { RecommendPatternTool } from "./mcp/class/tools/recommend-pattern-tool.js";
import { ScaffoldProjectTool } from "./mcp/class/tools/scaffold-project-tool.js";
import { ScanCodeTool } from "./mcp/class/tools/scan-code-tool.js";
import { VerifyChangesTool } from "./mcp/class/tools/verify-changes-tool.js";
import { ximMcpServerService } from "./mcp/class/xim-mcp-server.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SCAFFOLD_PRESET_REGISTRY = ScaffoldPresetRegistry.createDefault();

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
  const codeScanner = new FilesystemCodeScanner();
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
      new ScanCodeTool(codeScanner),
      new DesignArchitectureTool(architectureRepository, architectureStudioLauncher),
      new ReadArchitectureTool(architectureRepository),
      new ScaffoldProjectTool(createProjectScaffolder(config.gitWorkflow)),
    ];
    const server = ximMcpServerService.createXimMcpServer(config, tools, { repository });
    await ximMcpServerService.startStdioMcpServer(server);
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
    new ScanCommand(codeScanner),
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
  process.stderr.write(
    `${diagnosticErrorService.formatCaughtError("xim CLI entrypoint", error)}\n`,
  );
  process.exitCode = 1;
});
