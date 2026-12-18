import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export class DoctorOptions extends BaseCliOptions {
  private configPath: string | undefined;
  private targetCwd: string | undefined;

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): DoctorOptions {
    return new DoctorOptions(args);
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  public getTargetCwd(): string | undefined {
    return this.targetCwd;
  }

  public setTargetCwd(targetCwd: string | undefined): void {
    this.targetCwd = targetCwd;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue("--config"));
      return;
    }
    if (token === "--cwd") {
      this.setTargetCwd(scanner.readRequiredValue("--cwd"));
    }
  }
}
