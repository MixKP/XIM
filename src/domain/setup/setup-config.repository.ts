import type {
  LoadedConfigResult,
  PackageAssetHealth,
  PackageTemplateBundle,
  ResolvedMcpServerEntry,
  XimConfig,
} from "./setup-config.model.js";

export interface ConfigLoader {
  load(explicitConfigPath?: string, workspaceRoot?: string): Promise<LoadedConfigResult>;
  resolveMcpServerEntry(config: XimConfig): ResolvedMcpServerEntry;
  readPackageTemplates(): Promise<PackageTemplateBundle>;
  writeStarterConfig(workspaceRoot: string, isDryRun: boolean): Promise<string>;
  inspectPackageAssets(): Promise<PackageAssetHealth>;
}
