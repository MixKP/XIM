import type { EnvironmentAuditResult } from "../model/environment-check.js";

export interface EnvironmentChecker {
  audit(packageRoot: string, homeDir: string): Promise<EnvironmentAuditResult>;
  checkBinaries(binaries: readonly string[]): Promise<ReadonlyMap<string, boolean>>;
}
