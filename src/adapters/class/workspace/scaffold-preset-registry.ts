import type { ScaffoldPreset } from "../../../domain/model/project-scaffold.js";
import {
  GoModPresetStrategy,
  PythonUvPresetStrategy,
  RustCargoPresetStrategy,
  SpringBootPresetStrategy,
} from "./backend-and-systems-presets.js";
import type {
  ScaffoldPresetResolver,
  ScaffoldPresetStrategy,
} from "../../interface/scaffold-preset-strategy.js";
import {
  AngularPresetStrategy,
  HonoPresetStrategy,
  NestjsPresetStrategy,
  NextjsPresetStrategy,
  PnpmMonorepoPresetStrategy,
  TsCleanPresetStrategy,
  TurborepoPresetStrategy,
  VitePresetStrategy,
} from "./web-and-node-presets.js";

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

  public static createDefault(): ScaffoldPresetRegistry {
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
  }
}
