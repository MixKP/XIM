import type { InstallContext, InstallResult } from "../model/client-installer.js";
import type { TargetInstallMode } from "../model/setup-config.js";

export interface ClientInstallerStrategy {
  readonly mode: TargetInstallMode;
  install(context: InstallContext): Promise<InstallResult>;
}

export interface InstallerStrategyResolver {
  resolve(mode: TargetInstallMode): ClientInstallerStrategy;
}
