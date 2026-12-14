export type TargetScope = "project" | "global";

export type TargetInstallMode = "mcp-and-skill" | "antigravity-plugin";

export type McpCommandMode = "local-node" | "global-bin" | "npx" | "custom";

export interface McpCommandConfig {
  readonly mode: McpCommandMode;
  readonly command?: string;
  readonly args?: readonly string[];
}

export interface ScopedTargetConfig {
  readonly mode: TargetInstallMode;
  readonly mcpConfigPath?: string;
  readonly skillDir?: string;
  readonly pluginDir?: string;
}

export interface ClientTargetConfig {
  readonly enabled: boolean;
  readonly project?: ScopedTargetConfig;
  readonly global?: ScopedTargetConfig;
}

export interface AntiSlopConfig {
  readonly corePlaybooks: readonly string[];
  readonly requirePatternCheckBeforeCoding: boolean;
}

export interface XimConfig {
  readonly serverName: string;
  readonly knowledgeDirs: readonly string[];
  readonly defaultScope: TargetScope;
  readonly defaultTargets: readonly string[];
  readonly mcpCommand: McpCommandConfig;
  readonly antiSlop: AntiSlopConfig;
  readonly targets: Readonly<Record<string, ClientTargetConfig>>;
}
