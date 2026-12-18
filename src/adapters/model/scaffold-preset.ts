import type { PackageManager, PlannedCommand } from "../../domain/model/project-scaffold.js";

export interface GeneratedFileSpec {
  readonly filePath: string;
  readonly content: string;
}

export interface PresetBuildContext {
  readonly projectName: string;
  readonly targetDir: string;
  readonly parentDir: string;
  readonly directoryArg: string;
  readonly packageManager: PackageManager;
  readonly template?: string;
  readonly moduleName?: string;
  readonly shouldSkipInstall: boolean;
}

export interface PresetExecutionPlan {
  readonly requiredBinaries: readonly string[];
  readonly commands: readonly PlannedCommand[];
  readonly files: readonly GeneratedFileSpec[];
  readonly cleanupPaths?: readonly string[];
}
