import type {
  ScopedTargetConfig,
  TargetScope,
  XimConfig,
} from "../../domain/setup/setup-config.model.js";

export interface PlannedTargetInstall {
  readonly targetName: string;
  readonly scopedConfig: ScopedTargetConfig;
}

export interface ValidatedTargetPlan {
  readonly planned: readonly PlannedTargetInstall[];
  readonly skippedDisabled: readonly string[];
}

export class TargetInstallPlannerService {
  public planValidatedTargets(
    config: XimConfig,
    targetNames: readonly string[],
    scope: TargetScope,
  ): ValidatedTargetPlan {
    const planned: PlannedTargetInstall[] = [];
    const skippedDisabled: string[] = [];

    for (const targetName of targetNames) {
      const targetConfig = config.targets[targetName];
      if (targetConfig === undefined) {
        throw new Error(
          `Unknown target '${targetName}'. Available targets: ${Object.keys(config.targets).join(", ")}`,
        );
      }
      if (!targetConfig.enabled) {
        skippedDisabled.push(targetName);
        continue;
      }
      const scopedConfig = targetConfig[scope];
      if (scopedConfig === undefined) {
        throw new Error(
          `Target '${targetName}' does not define a '${scope}' scope in xim.config.json.`,
        );
      }
      planned.push({ targetName, scopedConfig });
    }

    return { planned, skippedDisabled };
  }
}

export const targetInstallPlannerService = new TargetInstallPlannerService();

export const planValidatedTargets = (
  config: XimConfig,
  targetNames: readonly string[],
  scope: TargetScope,
): ValidatedTargetPlan =>
  targetInstallPlannerService.planValidatedTargets(config, targetNames, scope);
