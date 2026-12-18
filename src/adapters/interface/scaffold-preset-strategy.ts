import type { ScaffoldPreset } from "../../domain/model/project-scaffold.js";
import type { PresetBuildContext, PresetExecutionPlan } from "../model/scaffold-preset.js";

export interface ScaffoldPresetStrategy {
  readonly preset: ScaffoldPreset;
  buildPlan(context: PresetBuildContext): PresetExecutionPlan;
}

export interface ScaffoldPresetResolver {
  resolve(preset: ScaffoldPreset): ScaffoldPresetStrategy;
}
