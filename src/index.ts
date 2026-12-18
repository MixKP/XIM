export {
  auditArchitectureBoundaries,
  formatArchitectureSummary,
  renderArchitectureMermaid,
} from "./domain/architecture/architecture-audit.service.js";
export { ARCHITECTURE_TECH_SLUGS } from "./domain/architecture/architecture-tech.model.js";
export {
  encodeSvgDataUri,
  getArchitectureTechVisual,
  getKindFallbackVisual,
  inferTechSlugFromText,
  listArchitectureTechVisuals,
  normalizeTechSlug,
} from "./domain/architecture/architecture-tech.service.js";
export type {
  ArchitectureKindVisualSpec,
  ArchitectureTechSlug,
  ArchitectureTechVisualSpec,
} from "./domain/architecture/architecture-tech.model.js";
export {
  ARCHITECTURE_NODE_KINDS,
  DEFAULT_ARCHITECTURE_FILE,
} from "./domain/architecture/architecture-diagram.model.js";
export type {
  ArchitectureBoundaryWarning,
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
  ArchitectureStudioSessionOutcome,
  DrawioCustomLibraryEntry,
  LaunchArchitectureStudioRequest,
} from "./domain/architecture/architecture-diagram.model.js";
export type { ArchitectureRepository } from "./domain/architecture/architecture.repository.js";
export type { ArchitectureStudioLauncher } from "./domain/architecture/architecture-studio.service.js";
export { parseDrawioXml } from "./domain/architecture/drawio-xml-parser.service.js";
export {
  appendTechNodeToDiagram,
  buildDrawioCustomLibraryEntries,
  renderDrawioCustomLibraryXml,
  renderDrawioXml,
} from "./domain/architecture/drawio-xml-renderer.service.js";
export { COMMIT_TYPES } from "./domain/git/git-commit.model.js";
export {
  findBlockedSecretFiles,
  formatCommitReceipt,
  formatConventionalCommit,
  formatMergeReceipt,
  formatWorktreeReceipt,
  parseHumanCommitInput,
} from "./domain/git/git-commit.service.js";
export type {
  CommitOutcome,
  CommitRequest,
  CommitType,
  FormattedCommitMessage,
  MergeBranchOutcome,
  MergeBranchRequest,
  ParsedHumanCommitHeader,
  PrepareWorktreeOutcome,
  PrepareWorktreeRequest,
} from "./domain/git/git-commit.model.js";
export type {
  GitCommitGateway,
  GitCommitGatewayFactory,
  GitMergeGateway,
  GitWorkflowGateway,
  GitWorkflowGatewayFactory,
  GitWorktreeGateway,
} from "./domain/git/git-workflow.repository.js";
export {
  isKnowledgeCategory,
  resolvePlaybookSlugAlias,
} from "./domain/knowledge/knowledge.service.js";
export { KNOWLEDGE_CATEGORIES } from "./domain/knowledge/knowledge.model.js";
export type {
  KnowledgeAuditIssue,
  KnowledgeCategory,
  KnowledgeEntry,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternRule,
  PatternSearchOptions,
} from "./domain/knowledge/knowledge.model.js";
export type {
  KnowledgeRepository,
  KnowledgeRepositoryFactory,
} from "./domain/knowledge/knowledge.repository.js";
export { extractMarkdownSections } from "./domain/knowledge/markdown-section.service.js";
export {
  buildPatternRecommendationReport,
  type RecommendPatternRequest,
} from "./domain/knowledge/pattern-recommendation.service.js";
export {
  isEntryCompatibleWithStack,
  normalizeFrameworkSlug,
  normalizeLanguageSlug,
} from "./domain/knowledge/project-stack.service.js";
export type {
  DetectedStack,
  ProjectStackDetector,
} from "./domain/knowledge/project-stack.service.js";
export {
  BACKEND_STACK_CHOICES,
  FRONTEND_STACK_CHOICES,
  PACKAGE_MANAGERS,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
} from "./domain/scaffold/project-scaffold.model.js";
export {
  buildFullStackScaffoldPlan,
  formatAvailableStacksCatalog,
  formatScaffoldReceipt,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  resolveBackendChoice,
  resolveFriendlyStackShorthand,
  resolveFrontendChoice,
} from "./domain/scaffold/project-scaffold.service.js";
export type {
  FullStackLayout,
  InitializedGitRepoSummary,
  PackageManager,
  PlannedCommand,
  ScaffoldMemberSpec,
  ScaffoldOutcome,
  ScaffoldPreset,
  ScaffoldRequest,
  ScaffoldTopology,
} from "./domain/scaffold/project-scaffold.model.js";
export type {
  ProjectScaffolder,
  ProjectScaffolderFactory,
} from "./domain/scaffold/project-scaffold.service.js";
export {
  computeEditDistance,
  suggestClosestCommand,
} from "./domain/setup/command-suggestion.service.js";
export type {
  AntiSlopConfig,
  ClientTargetConfig,
  GitWorkflowConfig,
  LoadedConfigResult,
  McpCommandConfig,
  McpCommandMode,
  McpServerStarter,
  PackageAssetHealth,
  PackageTemplateBundle,
  ScopedTargetConfig,
  TargetInstallMode,
  TargetScope,
  XimConfig,
} from "./domain/setup/setup-config.model.js";
export type { ConfigLoader } from "./domain/setup/setup-config.repository.js";
export type { ResolvedMcpServerEntry } from "./domain/setup/client-installer.service.js";
export { formatEnvironmentAuditReport } from "./domain/setup/environment-check.service.js";
export type {
  EnvironmentAuditResult,
  EnvironmentChecker,
  RequirementCheckItem,
} from "./domain/setup/environment-check.service.js";
export type {
  ClientInstallerStrategy,
  InstallContext,
  InstallerStrategyResolver,
  InstallResult,
} from "./domain/setup/client-installer.service.js";
export type {
  CliPrompter,
  MultiSelectPromptRequest,
  PromptChoice,
  SelectPromptRequest,
  TextPromptRequest,
} from "./domain/setup/interactive-prompt.service.js";
export {
  analyzeAddedCodeLine,
  analyzeChangedFilePath,
  formatVerificationReceipt,
  hasErrorSeverityViolations,
} from "./domain/verification/change-verification.service.js";
export type {
  ChangeVerifier,
  ChangeVerifierFactory,
} from "./domain/verification/change-verification.service.js";
export type {
  ChangeViolation,
  VerificationRuleId,
  VerificationSeverity,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "./domain/verification/change-verification.model.js";
export { XIM_VERSION } from "./domain/version.model.js";
export { HttpArchitectureStudioLauncher } from "./adapters/architecture/http-architecture-studio.adapter.js";
export { WorkspaceArchitectureRepository } from "./adapters/architecture/workspace-architecture.repository.js";
export { GitCliGateway } from "./adapters/git/git-cli.adapter.js";
export { GitDiffVerifier } from "./adapters/git/git-diff-verification.adapter.js";
export { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin-installer.adapter.js";
export { ClientInstallerRegistry } from "./adapters/installers/client-installer-registry.service.js";
export { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill-installer.adapter.js";
export { ManifestProjectStackDetector } from "./adapters/knowledge/manifest-project-stack.adapter.js";
export { MarkdownKnowledgeRepository } from "./adapters/knowledge/markdown-knowledge.repository.js";
export { CliProjectScaffolder } from "./adapters/scaffolders/cli-project-scaffold.adapter.js";
export { createDefaultScaffoldPresetRegistry } from "./adapters/scaffolders/scaffold-preset-registry.service.js";
export {
  createDefaultXimConfig,
  JsonConfigLoader,
} from "./adapters/system/json-config.repository.js";
export { ReadlineCliPrompter } from "./adapters/system/readline-prompt.adapter.js";
export { SystemEnvironmentChecker } from "./adapters/system/system-environment.adapter.js";
export { CliRouter } from "./cli/cli.router.js";
export type { CliCommand, CliCommandGroup, CliOptionHelp } from "./cli/cli-command.model.js";
export type { CliOutputWriter } from "./cli/cli.router.js";
export { registerXimPrompts } from "./mcp/xim-mcp-prompts.service.js";
export { registerXimResources } from "./mcp/xim-mcp-resources.service.js";
export { createXimMcpServer, startStdioMcpServer } from "./mcp/xim-mcp.server.js";
export type { McpTextResponse, McpTool } from "./mcp/mcp-tool.model.js";
