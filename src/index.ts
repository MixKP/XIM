export {
  auditArchitectureBoundaries,
  formatArchitectureSummary,
  renderArchitectureMermaid,
} from "./domain/architecture/architecture-auditor.js";
export {
  ARCHITECTURE_TECH_SLUGS,
  encodeSvgDataUri,
  getArchitectureTechVisual,
  getKindFallbackVisual,
  inferTechSlugFromText,
  listArchitectureTechVisuals,
  normalizeTechSlug,
} from "./domain/architecture/architecture-tech-icons.js";
export type {
  ArchitectureKindVisualSpec,
  ArchitectureTechSlug,
  ArchitectureTechVisualSpec,
} from "./domain/architecture/architecture-tech-icons.js";
export {
  ARCHITECTURE_NODE_KINDS,
  DEFAULT_ARCHITECTURE_FILE,
} from "./domain/architecture/architecture-types.js";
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
} from "./domain/architecture/architecture-types.js";
export { parseDrawioXml } from "./domain/architecture/drawio-xml-parser.js";
export {
  appendTechNodeToDiagram,
  buildDrawioCustomLibraryEntries,
  renderDrawioCustomLibraryXml,
  renderDrawioXml,
} from "./domain/architecture/drawio-xml-renderer.js";
export {
  COMMIT_TYPES,
  findBlockedSecretFiles,
  formatCommitReceipt,
  formatConventionalCommit,
  formatMergeReceipt,
  formatWorktreeReceipt,
  parseHumanCommitInput,
} from "./domain/git/git-commit.js";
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
} from "./domain/git/git-commit.js";
export {
  isKnowledgeCategory,
  KNOWLEDGE_CATEGORIES,
  resolvePlaybookSlugAlias,
} from "./domain/knowledge/knowledge.js";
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
} from "./domain/knowledge/knowledge.js";
export { extractMarkdownSections } from "./domain/knowledge/markdown-section.js";
export {
  buildPatternRecommendationReport,
  type RecommendPatternRequest,
} from "./domain/knowledge/pattern-recommendation.formatter.js";
export {
  isEntryCompatibleWithStack,
  normalizeFrameworkSlug,
  normalizeLanguageSlug,
} from "./domain/knowledge/project-stack.js";
export type { DetectedStack, ProjectStackDetector } from "./domain/knowledge/project-stack.js";
export {
  BACKEND_STACK_CHOICES,
  buildFullStackScaffoldPlan,
  formatAvailableStacksCatalog,
  formatScaffoldReceipt,
  FRONTEND_STACK_CHOICES,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  PACKAGE_MANAGERS,
  resolveBackendChoice,
  resolveFriendlyStackShorthand,
  resolveFrontendChoice,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
} from "./domain/scaffold/project-scaffold.js";
export type {
  FullStackLayout,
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
} from "./domain/scaffold/project-scaffold.js";
export { computeEditDistance, suggestClosestCommand } from "./domain/setup/command-suggestion.js";
export type {
  AntiSlopConfig,
  ClientTargetConfig,
  ConfigLoader,
  GitWorkflowConfig,
  LoadedConfigResult,
  McpCommandConfig,
  McpCommandMode,
  McpServerStarter,
  PackageAssetHealth,
  PackageTemplateBundle,
  ResolvedMcpServerEntry,
  ScopedTargetConfig,
  TargetInstallMode,
  TargetScope,
  XimConfig,
} from "./domain/setup/config.js";
export { formatEnvironmentAuditReport } from "./domain/setup/environment-check.js";
export type {
  EnvironmentAuditResult,
  EnvironmentChecker,
  RequirementCheckItem,
} from "./domain/setup/environment-check.js";
export type {
  ClientInstallerStrategy,
  InstallContext,
  InstallerStrategyResolver,
  InstallResult,
} from "./domain/setup/installer.js";
export type {
  CliPrompter,
  MultiSelectPromptRequest,
  PromptChoice,
  SelectPromptRequest,
  TextPromptRequest,
} from "./domain/setup/interactive-prompt.js";
export {
  analyzeAddedCodeLine,
  analyzeChangedFilePath,
  formatVerificationReceipt,
  hasErrorSeverityViolations,
} from "./domain/verification/change-verification.js";
export type {
  ChangeVerifier,
  ChangeVerifierFactory,
  ChangeViolation,
  VerificationRuleId,
  VerificationSeverity,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "./domain/verification/change-verification.js";
export { XIM_VERSION } from "./domain/version.js";
export { HttpArchitectureStudioLauncher } from "./adapters/architecture/http-architecture.studio.js";
export { WorkspaceArchitectureRepository } from "./adapters/architecture/workspace-architecture.repository.js";
export { GitCliGateway } from "./adapters/git/git-cli.gateway.js";
export { GitDiffVerifier } from "./adapters/git/git-diff.verifier.js";
export { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin.strategy.js";
export { ClientInstallerRegistry } from "./adapters/installers/client-installer.registry.js";
export { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill.strategy.js";
export { ManifestProjectStackDetector } from "./adapters/knowledge/manifest-project-stack.detector.js";
export { MarkdownKnowledgeRepository } from "./adapters/knowledge/markdown-knowledge.repository.js";
export { CliProjectScaffolder } from "./adapters/scaffolders/cli-project.scaffolder.js";
export { createDefaultScaffoldPresetRegistry } from "./adapters/scaffolders/scaffold-preset.registry.js";
export { createDefaultXimConfig, JsonConfigLoader } from "./adapters/system/json-config.loader.js";
export { ReadlineCliPrompter } from "./adapters/system/readline-prompter.js";
export { SystemEnvironmentChecker } from "./adapters/system/system-environment.checker.js";
export { CliRouter } from "./cli/cli-router.js";
export type { CliCommand, CliCommandGroup, CliOptionHelp } from "./cli/cli-command.js";
export type { CliOutputWriter } from "./cli/cli-router.js";
export { registerXimPrompts } from "./mcp/xim-mcp.prompts.js";
export { registerXimResources } from "./mcp/xim-mcp.resources.js";
export { createXimMcpServer, startStdioMcpServer } from "./mcp/xim-mcp.server.js";
export type { McpTextResponse, McpTool } from "./mcp/mcp-tool.js";
