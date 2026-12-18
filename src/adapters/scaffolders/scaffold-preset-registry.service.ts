import type { ScaffoldPreset } from "../../domain/scaffold/project-scaffold.model.js";
import {
  GoModPresetStrategy,
  PythonUvPresetStrategy,
  RustCargoPresetStrategy,
  SpringBootPresetStrategy,
} from "./backend-and-systems-presets.service.js";
import type { ScaffoldPresetResolver, ScaffoldPresetStrategy } from "./scaffold-preset.model.js";
import {
  AngularPresetStrategy,
  HonoPresetStrategy,
  NestjsPresetStrategy,
  NextjsPresetStrategy,
  PnpmMonorepoPresetStrategy,
  TsCleanPresetStrategy,
  TurborepoPresetStrategy,
  VitePresetStrategy,
} from "./web-and-node-presets.service.js";

export class ScaffoldPresetRegistry implements ScaffoldPresetResolver {
  private readonly strategies: ReadonlyMap<ScaffoldPreset, ScaffoldPresetStrategy>;

  public constructor(strategies: readonly ScaffoldPresetStrategy[]) {
    this.strategies = new Map(strategies.map((strategy) => [strategy.preset, strategy]));
  }

  public resolve(preset: ScaffoldPreset): ScaffoldPresetStrategy {
    const strategy = this.strategies.get(preset);
    if (strategy === undefined) {
      throw new Error(`No scaffold strategy registered for preset '${preset}'.`);
    }
    return strategy;
  }
}

export const createDefaultScaffoldPresetRegistry = (): ScaffoldPresetRegistry => {
  return new ScaffoldPresetRegistry([
    new VitePresetStrategy(),
    new NextjsPresetStrategy(),
    new AngularPresetStrategy(),
    new NestjsPresetStrategy(),
    new HonoPresetStrategy(),
    new TurborepoPresetStrategy(),
    new PnpmMonorepoPresetStrategy(),
    new TsCleanPresetStrategy(),
    new SpringBootPresetStrategy(),
    new PythonUvPresetStrategy(),
    new GoModPresetStrategy(),
    new RustCargoPresetStrategy(),
  ]);
};
