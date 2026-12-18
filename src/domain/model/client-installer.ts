import type { ResolvedMcpServerEntry, ScopedTargetConfig, TargetScope } from "./setup-config.js";

export type { ResolvedMcpServerEntry };

export interface InstallContext {
  readonly targetName: string;
  readonly scope: TargetScope;
  readonly scopedConfig: ScopedTargetConfig;
  readonly serverName: string;
  readonly mcpEntry: ResolvedMcpServerEntry;
  readonly skillMarkdownContent: string;
  readonly routerRuleMarkdownContent?: string;
  readonly workspaceRoot: string;
  readonly homeDir: string;
  readonly isDryRun: boolean;
}

export interface InstallResult {
  readonly targetName: string;
  readonly scope: TargetScope;
  readonly writtenPaths: readonly string[];
  readonly isDryRun: boolean;
}
