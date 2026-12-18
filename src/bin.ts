#!/usr/bin/env node
import os from "node:os";
import path from "node:path";
import { HttpArchitectureStudioLauncher } from "./adapters/architecture/http-architecture.studio.js";
import { WorkspaceArchitectureRepository } from "./adapters/architecture/workspace-architecture.repository.js";
import { GitCliGateway } from "./adapters/git/git-cli.gateway.js";
import { GitDiffVerifier } from "./adapters/git/git-diff.verifier.js";
import { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin.strategy.js";
import { ClientInstallerRegistry } from "./adapters/installers/client-installer.registry.js";
import { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill.strategy.js";
import { ManifestProjectStackDetector } from "./adapters/knowledge/manifest-project-stack.detector.js";
import { MarkdownKnowledgeRepository } from "./adapters/knowledge/markdown-knowledge.repository.js";
import { CliProjectScaffolder } from "./adapters/scaffolders/cli-project.scaffolder.js";
import { createDefaultScaffoldPresetRegistry } from "./adapters/scaffolders/scaffold-preset.registry.js";
import { JsonConfigLoader } from "./adapters/system/json-config.loader.js";
import { ReadlineCliPrompter } from "./adapters/system/readline-prompter.js";
import { SystemEnvironmentChecker } from "./adapters/system/system-environment.checker.js";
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
import type { GitWorkflowConfig, XimConfig } from "./domain/setup/config.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SCAFFOLD_PRESET_REGISTRY = createDefaultScaffoldPresetRegistry();

function createKnowledgeRepository(config: XimConfig): MarkdownKnowledgeRepository {
  return new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);
}

function createGitGateway(workflowConfig: GitWorkflowConfig): GitCliGateway {
  return new GitCliGateway(workflowConfig);
}

function createProjectScaffolder(workflowConfig: GitWorkflowConfig): CliProjectScaffolder {
  return new CliProjectScaffolder(workflowConfig, SCAFFOLD_PRESET_REGISTRY);
}

async function runCli(): Promise<void> {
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

  const router = new CliRouter([
    new InitCommand({
      packageRoot: PACKAGE_ROOT,
      homeDir: os.homedir(),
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
    new DoctorCommand(configLoader, createKnowledgeRepository, stackDetector),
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
