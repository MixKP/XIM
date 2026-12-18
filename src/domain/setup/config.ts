export type TargetScope = "project" | "global";

export type TargetInstallMode = "mcp-and-skill" | "antigravity-plugin";

export type McpCommandMode = "local-node" | "global-bin" | "npx" | "custom";

export type McpCommandConfig =
  | {
      readonly mode: "local-node" | "global-bin" | "npx";
    }
  | {
      readonly mode: "custom";
      readonly command: string;
      readonly args?: readonly string[];
    };

export interface ResolvedMcpServerEntry {
  readonly command: string;
  readonly args: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

export type ScopedTargetConfig =
  | {
      readonly mode: "mcp-and-skill";
      readonly mcpConfigPath: string;
      readonly skillDir: string;
    }
  | {
      readonly mode: "antigravity-plugin";
      readonly pluginDir: string;
    };

export interface ClientTargetConfig {
  readonly enabled: boolean;
  readonly project?: ScopedTargetConfig;
  readonly global?: ScopedTargetConfig;
}

export interface AntiSlopConfig {
  readonly corePlaybooks: readonly string[];
}

export interface GitWorkflowConfig {
  readonly mainBranch: string;
  readonly devBranch: string;
  readonly branchPrefixes: readonly string[];
  readonly blockDirectCommitOnProtectedBranches: boolean;
  readonly useCommitizenCheck: boolean;
}

export interface XimConfig {
  readonly serverName: string;
  readonly knowledgeDirs: readonly string[];
  readonly defaultScope: TargetScope;
  readonly defaultTargets: readonly string[];
  readonly mcpCommand: McpCommandConfig;
  readonly antiSlop: AntiSlopConfig;
  readonly gitWorkflow: GitWorkflowConfig;
  readonly targets: Readonly<Record<string, ClientTargetConfig>>;
}

export interface LoadedConfigResult {
  readonly config: XimConfig;
  readonly configSourcePath: string | null;
}

export interface PackageTemplateBundle {
  readonly skillMarkdownContent: string;
  readonly routerRuleMarkdownContent?: string;
}

export interface PackageAssetHealth {
  readonly skillTemplatePath: string;
  readonly hasSkillTemplate: boolean;
  readonly rulesTemplatePath: string;
  readonly hasRulesTemplate: boolean;
  readonly distBinPath: string;
  readonly hasDistBin: boolean;
}

export type McpServerStarter = (configPath?: string) => Promise<void>;

export interface ConfigLoader {
  load(explicitConfigPath?: string, workspaceRoot?: string): Promise<LoadedConfigResult>;
  resolveMcpServerEntry(config: XimConfig): ResolvedMcpServerEntry;
  readPackageTemplates(): Promise<PackageTemplateBundle>;
  writeStarterConfig(workspaceRoot: string, isDryRun: boolean): Promise<string>;
  inspectPackageAssets(): Promise<PackageAssetHealth>;
}
