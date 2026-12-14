import type { ScopedTargetConfig, TargetInstallMode, TargetScope } from "./config.js";

export interface ResolvedMcpServerEntry {
  readonly command: string;
  readonly args: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

export interface InstallContext {
  readonly targetName: string;
  readonly scope: TargetScope;
  readonly scopedConfig: ScopedTargetConfig;
  readonly serverName: string;
  readonly mcpEntry: ResolvedMcpServerEntry;
  readonly skillMarkdownContent: string;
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
