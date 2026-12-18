export { CliProjectScaffolder } from "./adapters/cli-project.scaffolder.js";
export {
  isNodeErrorWithCode,
  isPlainRecord,
  pathExists,
  readValidatedJsonObject,
  resolveUserPath,
} from "./adapters/filesystem-path.js";
export { parseKnowledgeMarkdown } from "./adapters/frontmatter-parser.js";
export { GitCliGateway } from "./adapters/git-cli.gateway.js";
export { GitDiffVerifier } from "./adapters/git-diff.verifier.js";
export { HttpArchitectureStudioLauncher } from "./adapters/http-architecture.studio.js";
export { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin.strategy.js";
export { ClientInstallerRegistry } from "./adapters/installers/client-installer.registry.js";
export { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill.strategy.js";
export {
  createDefaultXimConfig,
  JsonConfigLoader,
  resolveMcpServerEntry,
} from "./adapters/json-config.loader.js";
export { ManifestProjectStackDetector } from "./adapters/manifest-project-stack.detector.js";
export { MarkdownKnowledgeRepository } from "./adapters/markdown-knowledge.repository.js";
export { ReadlineCliPrompter } from "./adapters/readline-cli.prompter.js";
export { SystemEnvironmentChecker } from "./adapters/system-environment.checker.js";
export { WorkspaceArchitectureRepository } from "./adapters/workspace-architecture.repository.js";
export {
  GoModPresetStrategy,
  PythonUvPresetStrategy,
  RustCargoPresetStrategy,
  SpringBootPresetStrategy,
} from "./adapters/scaffolders/backend-and-systems.presets.js";
export {
  createDefaultScaffoldPresetRegistry,
  ScaffoldPresetRegistry,
} from "./adapters/scaffolders/scaffold-preset.registry.js";
export type {
  GeneratedFileSpec,
  PresetBuildContext,
  PresetExecutionPlan,
  ScaffoldPresetResolver,
  ScaffoldPresetStrategy,
} from "./adapters/scaffolders/scaffold-preset.strategy.js";
export {
  AngularPresetStrategy,
  HonoPresetStrategy,
  NestjsPresetStrategy,
  NextjsPresetStrategy,
  PnpmMonorepoPresetStrategy,
  TsCleanPresetStrategy,
  TurborepoPresetStrategy,
  VitePresetStrategy,
} from "./adapters/scaffolders/web-and-node.presets.js";
export type { CliCommand, CliCommandGroup, CliOptionHelp } from "./cli/cli-command.js";
export { readRequiredFlagValue } from "./cli/cli-flag-reader.js";
export { CliRouter } from "./cli/cli-router.js";
export type { CliOutputWriter } from "./cli/cli-router.js";
export { ArchCommand } from "./cli/commands/arch.command.js";
export { CommitCommand } from "./cli/commands/commit.command.js";
export { DoctorCommand } from "./cli/commands/doctor.command.js";
export { GetCommand } from "./cli/commands/get.command.js";
export { InitCommand } from "./cli/commands/init.command.js";
export { ListCommand } from "./cli/commands/list.command.js";
export { McpCommand } from "./cli/commands/mcp.command.js";
export { MergeCommand } from "./cli/commands/merge.command.js";
export { RecommendCommand } from "./cli/commands/recommend.command.js";
export { ScaffoldCommand } from "./cli/commands/scaffold.command.js";
export { VerifyCommand } from "./cli/commands/verify.command.js";
export { WorktreeCommand } from "./cli/commands/worktree.command.js";
export {
  appendTechNodeToDiagram,
  ARCHITECTURE_NODE_KINDS,
  auditArchitectureBoundaries,
  buildDrawioCustomLibraryEntries,
  DEFAULT_ARCHITECTURE_FILE,
  formatArchitectureSummary,
  parseDrawioXml,
  renderArchitectureMermaid,
  renderDrawioCustomLibraryXml,
  renderDrawioXml,
} from "./domain/architecture-diagram.js";
export type {
  ArchitectureBoundaryWarning,
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
  ArchitectureRepository,
  ArchitectureStudioLauncher,
  ArchitectureStudioSessionOutcome,
  DrawioCustomLibraryEntry,
  LaunchArchitectureStudioRequest,
} from "./domain/architecture-diagram.js";
export {
  ARCHITECTURE_TECH_SLUGS,
  encodeSvgDataUri,
  getArchitectureTechVisual,
  getKindFallbackVisual,
  inferTechSlugFromText,
  listArchitectureTechVisuals,
  normalizeTechSlug,
} from "./domain/architecture-tech-icons.js";
export type {
  ArchitectureKindVisualSpec,
  ArchitectureTechSlug,
  ArchitectureTechVisualSpec,
} from "./domain/architecture-tech-icons.js";
export type {
  CliPrompter,
  MultiSelectPromptRequest,
  PromptChoice,
  SelectPromptRequest,
  TextPromptRequest,
} from "./domain/cli-prompt.js";
export { computeEditDistance, suggestClosestCommand } from "./domain/cli-suggestion.js";
export { formatEnvironmentAuditReport } from "./domain/environment-check.js";
export type {
  EnvironmentAuditResult,
  EnvironmentChecker,
  RequirementCheckItem,
} from "./domain/environment-check.js";
export {
  analyzeAddedCodeLine,
  analyzeChangedFilePath,
  formatVerificationReceipt,
  hasErrorSeverityViolations,
} from "./domain/change-verification.js";
export type {
  ChangeVerifier,
  ChangeVerifierFactory,
  ChangeViolation,
  VerificationRuleId,
  VerificationSeverity,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "./domain/change-verification.js";
export type {
  AntiSlopConfig,
  ClientTargetConfig,
  ConfigLoader,
  GitWorkflowConfig,
  LoadedConfigResult,
  McpCommandConfig,
  McpCommandMode,
  ResolvedMcpServerEntry,
  ScopedTargetConfig,
  TargetInstallMode,
  TargetScope,
  XimConfig,
} from "./domain/config.js";
export {
  COMMIT_TYPES,
  findBlockedSecretFiles,
  formatCommitReceipt,
  formatConventionalCommit,
  formatMergeReceipt,
  formatWorktreeReceipt,
  parseHumanCommitInput,
} from "./domain/git-commit.js";
export type {
  CommitOutcome,
  CommitRequest,
  CommitType,
  FormattedCommitMessage,
  GitCommitGateway,
  GitCommitGatewayFactory,
  GitMergeGateway,
  GitWorkflowGateway,
  GitWorkflowGatewayFactory,
  GitWorktreeGateway,
  MergeBranchOutcome,
  MergeBranchRequest,
  ParsedHumanCommitHeader,
  PrepareWorktreeOutcome,
  PrepareWorktreeRequest,
} from "./domain/git-commit.js";
export type {
  ClientInstallerStrategy,
  InstallContext,
  InstallerStrategyResolver,
  InstallResult,
} from "./domain/installer.js";
export {
  isKnowledgeCategory,
  KNOWLEDGE_CATEGORIES,
  resolvePlaybookSlugAlias,
} from "./domain/knowledge.js";
export type {
  KnowledgeAuditIssue,
  KnowledgeCategory,
  KnowledgeEntry,
  KnowledgeRepository,
  KnowledgeRepositoryFactory,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternRule,
  PatternSearchOptions,
} from "./domain/knowledge.js";
export { extractMarkdownSections } from "./domain/markdown-section.js";
export type { ExtractedMarkdownSections } from "./domain/markdown-section.js";
export {
  BACKEND_STACK_CHOICES,
  buildFullStackScaffoldPlan,
  formatAvailableStacksCatalog,
  formatScaffoldReceipt,
  FRIENDLY_STACK_NAMES,
  FRONTEND_STACK_CHOICES,
  HONO_TEMPLATES,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  PACKAGE_MANAGERS,
  resolveBackendChoice,
  resolveFriendlyStackShorthand,
  resolveFrontendChoice,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  VITE_TEMPLATES,
} from "./domain/project-scaffold.js";
export type {
  BackendStackId,
  FriendlyStackResolution,
  FrontendStackId,
  FullStackLayout,
  FullStackScaffoldPlan,
  HonoTemplate,
  InitializedGitRepoSummary,
  PackageManager,
  PlannedCommand,
  ProjectScaffolder,
  ProjectScaffolderFactory,
  ScaffoldMemberSpec,
  ScaffoldOutcome,
  ScaffoldPreset,
  ScaffoldRequest,
  ScaffoldTopology,
  StackChoiceDefinition,
  ViteTemplate,
} from "./domain/project-scaffold.js";
export {
  isEntryCompatibleWithStack,
  normalizeFrameworkSlug,
  normalizeLanguageSlug,
} from "./domain/project-stack.js";
export type { DetectedStack, ProjectStackDetector } from "./domain/project-stack.js";
export { XIM_VERSION } from "./domain/version.js";
export {
  GIT_MUTATION_TOOL_ANNOTATIONS,
  READ_ONLY_TOOL_ANNOTATIONS,
  SCAFFOLD_TOOL_ANNOTATIONS,
} from "./mcp/mcp-tool.js";
export type { McpTextResponse, McpTool } from "./mcp/mcp-tool.js";
export { CreateCommitTool } from "./mcp/tools/create-commit.tool.js";
export { DesignArchitectureTool } from "./mcp/tools/design-architecture.tool.js";
export { DoctorTool } from "./mcp/tools/doctor.tool.js";
export { GetKnowledgeTool } from "./mcp/tools/get-knowledge.tool.js";
export { ListKnowledgeTool } from "./mcp/tools/list-knowledge.tool.js";
export { MergeBranchTool } from "./mcp/tools/merge-branch.tool.js";
export { PrepareWorktreeTool } from "./mcp/tools/prepare-worktree.tool.js";
export { ReadArchitectureTool } from "./mcp/tools/read-architecture.tool.js";
export { RecommendPatternTool } from "./mcp/tools/recommend-pattern.tool.js";
export { ScaffoldProjectTool } from "./mcp/tools/scaffold-project.tool.js";
export { VerifyChangesTool } from "./mcp/tools/verify-changes.tool.js";
export { registerXimPrompts } from "./mcp/xim-mcp.prompts.js";
export { registerXimResources } from "./mcp/xim-mcp.resources.js";
export { createXimMcpServer, startStdioMcpServer } from "./mcp/xim-mcp.server.js";
export type { XimMcpServerOptions } from "./mcp/xim-mcp.server.js";
