export { parseKnowledgeMarkdown } from "./adapters/frontmatter-parser.js";
export { AntigravityPluginInstallerStrategy } from "./adapters/installers/antigravity-plugin.strategy.js";
export { ClientInstallerRegistry } from "./adapters/installers/client-installer.registry.js";
export { McpAndSkillInstallerStrategy } from "./adapters/installers/mcp-and-skill.strategy.js";
export {
  createDefaultXimConfig,
  JsonConfigLoader,
  resolveMcpServerEntry,
} from "./adapters/json-config.loader.js";
export { MarkdownKnowledgeRepository } from "./adapters/markdown-knowledge.repository.js";
export { CliRouter } from "./cli/cli-router.js";
export { DoctorCommand } from "./cli/commands/doctor.command.js";
export { GetCommand } from "./cli/commands/get.command.js";
export { InitCommand } from "./cli/commands/init.command.js";
export { ListCommand } from "./cli/commands/list.command.js";
export { McpCommand } from "./cli/commands/mcp.command.js";
export type {
  AntiSlopConfig,
  ClientTargetConfig,
  McpCommandConfig,
  McpCommandMode,
  ScopedTargetConfig,
  TargetInstallMode,
  TargetScope,
  XimConfig,
} from "./domain/config.js";
export type {
  ClientInstallerStrategy,
  InstallContext,
  InstallResult,
  ResolvedMcpServerEntry,
} from "./domain/installer.js";
export type {
  KnowledgeCategory,
  KnowledgeEntry,
  KnowledgeRepository,
  KnowledgeSearchQuery,
  KnowledgeSummary,
  PatternRecommendation,
  PatternRule,
} from "./domain/knowledge.js";
export type { McpTextResponse, McpTool } from "./mcp/mcp-tool.js";
export { GetKnowledgeTool } from "./mcp/tools/get-knowledge.tool.js";
export { ListKnowledgeTool } from "./mcp/tools/list-knowledge.tool.js";
export { RecommendPatternTool } from "./mcp/tools/recommend-pattern.tool.js";
export { createXimMcpServer, startStdioMcpServer } from "./mcp/xim-mcp.server.js";
