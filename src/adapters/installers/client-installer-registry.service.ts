import type { TargetInstallMode } from "../../domain/setup/setup-config.model.js";
import type {
  ClientInstallerStrategy,
  InstallerStrategyResolver,
} from "../../domain/setup/client-installer.service.js";

export class ClientInstallerRegistry implements InstallerStrategyResolver {
  private readonly strategies: ReadonlyMap<TargetInstallMode, ClientInstallerStrategy>;

  public constructor(strategies: readonly ClientInstallerStrategy[]) {
    this.strategies = new Map(strategies.map((strategy) => [strategy.mode, strategy]));
  }

  public resolve(mode: TargetInstallMode): ClientInstallerStrategy {
    const strategy = this.strategies.get(mode);
    if (strategy === undefined) {
      throw new Error(`No installer strategy registered for mode '${mode}'.`);
    }
    return strategy;
  }
}
