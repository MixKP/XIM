import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export class VerifyOptions extends BaseCliOptions {
  private shouldCheckStagedOnly = false;
  private targetCwd: string | undefined;

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): VerifyOptions {
    return new VerifyOptions(args);
  }

  public getShouldCheckStagedOnly(): boolean {
    return this.shouldCheckStagedOnly;
  }

  public setShouldCheckStagedOnly(shouldCheckStagedOnly: boolean): void {
    this.shouldCheckStagedOnly = shouldCheckStagedOnly;
  }

  public getTargetCwd(): string | undefined {
    return this.targetCwd;
  }

  public setTargetCwd(targetCwd: string | undefined): void {
    this.targetCwd = targetCwd;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--staged") {
      this.setShouldCheckStagedOnly(true);
      return;
    }
    if (token === "--cwd") {
      this.setTargetCwd(scanner.readRequiredValue("--cwd"));
      return;
    }
    throw new Error(`Unknown option for 'xim verify': ${token}`);
  }
}
