import type {
  LoadedConfigResult,
  PackageAssetHealth,
  PackageTemplateBundle,
  XimConfig,
} from "../model/setup-config.js";
import type { ResolvedMcpServerEntry } from "../model/client-installer.js";

export interface ConfigLoader {
  load(explicitConfigPath?: string, workspaceRoot?: string): Promise<LoadedConfigResult>;
  resolveMcpServerEntry(config: XimConfig): ResolvedMcpServerEntry;
  readPackageTemplates(): Promise<PackageTemplateBundle>;
  writeStarterConfig(workspaceRoot: string, isDryRun: boolean): Promise<string>;
  inspectPackageAssets(): Promise<PackageAssetHealth>;
}
