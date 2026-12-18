#!/usr/bin/env node
import path from "node:path";
import { CliProjectScaffolder } from "./adapters/cli-project.scaffolder.js";
import { GitCliGateway } from "./adapters/git-cli.gateway.js";
import { GitDiffVerifier } from "./adapters/git-diff.verifier.js";
import { HttpArchitectureStudioLauncher } from "./adapters/http-architecture.studio.js";
import { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin.strategy.js";
import { ClientInstallerRegistry } from "./adapters/installers/client-installer.registry.js";
import { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill.strategy.js";
import { JsonConfigLoader } from "./adapters/json-config.loader.js";
import { ManifestProjectStackDetector } from "./adapters/manifest-project-stack.detector.js";
import { MarkdownKnowledgeRepository } from "./adapters/markdown-knowledge.repository.js";
import { ReadlineCliPrompter } from "./adapters/readline-cli.prompter.js";
import { createDefaultScaffoldPresetRegistry } from "./adapters/scaffolders/scaffold-preset.registry.js";
import { SystemEnvironmentChecker } from "./adapters/system-environment.checker.js";
import { WorkspaceArchitectureRepository } from "./adapters/workspace-architecture.repository.js";
import { CliRouter } from "./cli/cli-router.js";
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
import type { GitWorkflowConfig, XimConfig } from "./domain/config.js";

async function runCli(): Promise<void> {
  const packageRoot = path.resolve(import.meta.dirname, "..");
  const configLoader = new JsonConfigLoader(packageRoot);
  const stackDetector = new ManifestProjectStackDetector();
  const installerRegistry = new ClientInstallerRegistry([
    new McpAndSkillInstallerStrategy(),
    new AntigravityPluginInstallerStrategy(),
  ]);
  const createKnowledgeRepository = (config: XimConfig): MarkdownKnowledgeRepository =>
    new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);
  const createGitGateway = (workflowConfig: GitWorkflowConfig): GitCliGateway =>
    new GitCliGateway(workflowConfig);
  const scaffoldPresetRegistry = createDefaultScaffoldPresetRegistry();
  const createProjectScaffolder = (workflowConfig: GitWorkflowConfig): CliProjectScaffolder =>
    new CliProjectScaffolder(workflowConfig, scaffoldPresetRegistry);
  const changeVerifier = new GitDiffVerifier();
  const environmentChecker = new SystemEnvironmentChecker();
  const prompter = new ReadlineCliPrompter();
  const architectureRepository = new WorkspaceArchitectureRepository();
  const architectureStudioLauncher = new HttpArchitectureStudioLauncher(architectureRepository);

  const router = new CliRouter([
    new InitCommand({
      packageRoot,
      configLoader,
      installerRegistry,
      environmentChecker,
      prompter,
    }),
    new McpCommand(
      configLoader,
      createKnowledgeRepository,
      createGitGateway,
      stackDetector,
      createProjectScaffolder,
      changeVerifier,
      architectureRepository,
      architectureStudioLauncher,
    ),
    new ScaffoldCommand(configLoader, createProjectScaffolder, prompter),
    new ArchCommand(architectureRepository, architectureStudioLauncher),
    new RecommendCommand(configLoader, createKnowledgeRepository, stackDetector),
    new VerifyCommand(changeVerifier),
    new CommitCommand(configLoader, createGitGateway),
    new MergeCommand(configLoader, createGitGateway),
    new WorktreeCommand(configLoader, createGitGateway),
    new ListCommand(configLoader, createKnowledgeRepository),
    new GetCommand(configLoader, createKnowledgeRepository),
    new DoctorCommand(packageRoot, configLoader, createKnowledgeRepository, stackDetector),
  ]);

  const exitCode = await router.dispatch(process.argv.slice(2));
  if (exitCode !== 0) {
    process.exitCode = exitCode;
  }
}

runCli().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`xim error: ${message}\n`);
  process.exitCode = 1;
});
