import type { ScopedTargetConfig } from "../../domain/model/setup-config.js";

export interface PlannedTargetInstall {
  readonly targetName: string;
  readonly scopedConfig: ScopedTargetConfig;
}

export interface ValidatedTargetPlan {
  readonly planned: readonly PlannedTargetInstall[];
  readonly skippedDisabled: readonly string[];
}
