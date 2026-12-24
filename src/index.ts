export { architectureAuditService } from "./domain/class/architecture/architecture-audit-service.js";
export { ARCHITECTURE_TECH_SLUGS } from "./domain/model/architecture-tech.js";
export { architectureTechService } from "./domain/class/architecture/architecture-tech-service.js";
export type {
  ArchitectureKindVisualSpec,
  ArchitectureTechSlug,
  ArchitectureTechVisualSpec,
} from "./domain/model/architecture-tech.js";
export {
  ARCHITECTURE_NODE_KINDS,
  DEFAULT_ARCHITECTURE_FILE,
} from "./domain/model/architecture-diagram.js";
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
} from "./domain/model/architecture-diagram.js";
export type { ArchitectureRepository } from "./domain/repository/architecture-repository.js";
export type { ArchitectureStudioLauncher } from "./domain/interface/architecture-studio-launcher.js";
export { drawioXmlParserService } from "./domain/class/architecture/drawio-xml-parser-service.js";
export { drawioXmlRendererService } from "./domain/class/architecture/drawio-xml-renderer-service.js";
export { COMMIT_TYPES, MAINTENANCE_CATEGORIES, SEMVER_IMPACTS } from "./domain/model/git-commit.js";
export { gitCommitService } from "./domain/class/git/git-commit-service.js";
export type {
  CommitMaintenanceClassification,
  CommitOutcome,
  CommitRequest,
  CommitType,
  FormattedCommitMessage,
  MaintenanceCategory,
  MergeBranchOutcome,
  MergeBranchRequest,
  ParsedHumanCommitHeader,
  PrepareWorktreeOutcome,
  PrepareWorktreeRequest,
  SemverImpact,
} from "./domain/model/git-commit.js";
export type {
  GitCommitGateway,
  GitCommitGatewayFactory,
  GitMergeGateway,
  GitWorkflowGateway,
  GitWorkflowGatewayFactory,
  GitWorktreeGateway,
} from "./domain/repository/git-workflow-gateway.js";
export { knowledgeService } from "./domain/class/knowledge/knowledge-service.js";
export { KNOWLEDGE_CATEGORIES } from "./domain/model/knowledge.js";
export type {
  KnowledgeAuditIssue,
  KnowledgeCategory,
  KnowledgeEntry,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternRule,
  PatternSearchOptions,
} from "./domain/model/knowledge.js";
export type {
  KnowledgeRepository,
  KnowledgeRepositoryFactory,
} from "./domain/repository/knowledge-repository.js";
export { markdownSectionService } from "./domain/class/knowledge/markdown-section-service.js";
export { patternRecommendationService } from "./domain/class/knowledge/pattern-recommendation-service.js";
export type { RecommendPatternRequest } from "./domain/model/pattern-recommendation.js";
export { projectStackService } from "./domain/class/knowledge/project-stack-service.js";
export type { DetectedStack } from "./domain/model/project-stack.js";
export type { ProjectStackDetector } from "./domain/interface/project-stack-detector.js";
export {
  BACKEND_STACK_CHOICES,
  FRONTEND_STACK_CHOICES,
  PACKAGE_MANAGERS,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
} from "./domain/model/project-scaffold.js";
export { projectScaffoldService } from "./domain/class/workspace/project-scaffold-service.js";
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
} from "./domain/model/project-scaffold.js";
export type {
  ProjectScaffolder,
  ProjectScaffolderFactory,
} from "./domain/interface/project-scaffolder.js";
export { commandSuggestionService } from "./domain/class/foundation/command-suggestion-service.js";
export { diagnosticErrorService } from "./domain/class/foundation/diagnostic-error-service.js";
export type {
  DiagnosticFailure,
  DiagnosticFailureCode,
} from "./domain/model/diagnostic-failure.js";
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
} from "./domain/model/setup-config.js";
export type { ConfigLoader } from "./domain/repository/config-loader.js";
export type { ResolvedMcpServerEntry } from "./domain/model/client-installer.js";
export { environmentCheckService } from "./domain/class/workspace/environment-check-service.js";
export type {
  EnvironmentAuditResult,
  RequirementCheckItem,
} from "./domain/model/environment-check.js";
export type { EnvironmentChecker } from "./domain/interface/environment-checker.js";
export type {
  ClientInstallerStrategy,
  InstallerStrategyResolver,
} from "./domain/interface/client-installer-strategy.js";
export type { InstallContext, InstallResult } from "./domain/model/client-installer.js";
export type { CliPrompter } from "./domain/interface/cli-prompter.js";
export type {
  MultiSelectPromptRequest,
  PromptChoice,
  SelectPromptRequest,
  TextPromptRequest,
} from "./domain/model/interactive-prompt.js";
export { changeVerificationService } from "./domain/class/scan/change-verification-service.js";
export { codeMetricsService } from "./domain/class/scan/code-metrics-service.js";
export { codeScanReportService } from "./domain/class/scan/code-scan-report-service.js";
export { owaspRuleService } from "./domain/class/scan/owasp-rule-service.js";
export { sonarSmellService } from "./domain/class/scan/sonar-smell-service.js";
export type { WorkspaceCodeScanner } from "./domain/interface/workspace-code-scanner.js";
export type {
  CodeScanCompleted,
  CodeScanFailure,
  CodeScanFailureCode,
  CodeScanFinding,
  CodeScanOutcome,
  CodeScanReport,
  CodeScanRequest,
  CodeScanSummary,
  LexicalToken,
  QualityGateStatus,
  ScanIssueCategory,
  ScanIssueSeverity,
  ScannableFile,
  SonarRating,
} from "./domain/model/code-scan.js";
export { markdownRuleService } from "./domain/class/knowledge/markdown-rule-service.js";
export { DEFAULT_MARKDOWN_LINT_CONFIG } from "./domain/model/markdown-lint-config.js";
export type {
  MarkdownLintConfig,
  MarkdownLintIssue,
  MarkdownRuleOptionMap,
  MarkdownRuleSetting,
} from "./domain/model/markdown-lint-config.js";
export type { ChangeVerifier, ChangeVerifierFactory } from "./domain/interface/change-verifier.js";
export type {
  ChangeViolation,
  VerificationRuleId,
  VerificationSeverity,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "./domain/model/change-verification.js";
export { XIM_PACKAGE_NAME, XIM_VERSION } from "./domain/model/version.js";
export { HttpArchitectureStudioLauncher } from "./adapters/class/architecture/http-architecture-studio-launcher.js";
export { WorkspaceArchitectureRepository } from "./adapters/repository/workspace-architecture-repository.js";
export { GitCliGateway } from "./adapters/class/git/git-cli-gateway.js";
export { GitDiffVerifier } from "./adapters/class/git/git-diff-verifier.js";
export { FilesystemCodeScanner } from "./adapters/class/scan/filesystem-code-scanner.js";
export { markdownLintService } from "./adapters/class/knowledge/markdown-lint-service.js";
export { AntigravityPluginInstallerStrategy } from "./adapters/class/workspace/antigravity-plugin-installer-strategy.js";
export { ClientInstallerRegistry } from "./adapters/class/workspace/client-installer-registry.js";
export { McpAndSkillInstallerStrategy } from "./adapters/class/workspace/mcp-and-skill-installer-strategy.js";
export { ManifestProjectStackDetector } from "./adapters/class/knowledge/manifest-project-stack-detector.js";
export { MarkdownKnowledgeRepository } from "./adapters/repository/markdown-knowledge-repository.js";
export { CliProjectScaffolder } from "./adapters/class/workspace/cli-project-scaffolder.js";
export { ScaffoldPresetRegistry } from "./adapters/class/workspace/scaffold-preset-registry.js";
export { JsonConfigLoader } from "./adapters/repository/json-config-loader.js";
export { ReadlineCliPrompter } from "./adapters/class/foundation/readline-cli-prompter.js";
export { SystemEnvironmentChecker } from "./adapters/class/workspace/system-environment-checker.js";
export { CliRouter } from "./cli/class/cli-router.js";
export { ScanCommand } from "./cli/class/commands/scan-command.js";
export { ScanOptions } from "./cli/class/options/scan-options.js";
export { ScanCodeTool } from "./mcp/class/tools/scan-code-tool.js";
export type { CliCommand } from "./cli/interface/cli-command.js";
export type { CliCommandGroup, CliOptionHelp } from "./cli/model/cli-command-help.js";
export type { CliOutputWriter } from "./cli/class/cli-router.js";
export { ximMcpPromptsService } from "./mcp/class/xim-mcp-prompts-service.js";
export { ximMcpResourcesService } from "./mcp/class/xim-mcp-resources-service.js";
export { ximMcpServerService } from "./mcp/class/xim-mcp-server.js";
export type { McpTextResponse, XimMcpServerOptions } from "./mcp/model/mcp-tool-response.js";
export type { McpTool } from "./mcp/interface/mcp-tool.js";
