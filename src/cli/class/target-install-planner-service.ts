import type { TargetScope, XimConfig } from "../../domain/model/setup-config.js";
import type { PlannedTargetInstall, ValidatedTargetPlan } from "../model/target-install-plan.js";

class TargetInstallPlannerService {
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
