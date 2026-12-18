import type {
  ResolvedMcpServerEntry,
  ScopedTargetConfig,
  TargetInstallMode,
  TargetScope,
} from "./setup-config.model.js";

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

export interface ClientInstallerStrategy {
  readonly mode: TargetInstallMode;
  install(context: InstallContext): Promise<InstallResult>;
}

export interface InstallerStrategyResolver {
  resolve(mode: TargetInstallMode): ClientInstallerStrategy;
}
