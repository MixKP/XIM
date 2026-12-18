import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export class MergeOptions extends BaseCliOptions {
  private branch: string | undefined;
  private shouldDeleteBranch = false;
  private cwd: string | undefined;
  private configPath: string | undefined;

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): MergeOptions {
    return new MergeOptions(args);
  }

  public getBranch(): string | undefined {
    return this.branch;
  }

  public setBranch(branch: string | undefined): void {
    this.branch = branch;
  }

  public getShouldDeleteBranch(): boolean {
    return this.shouldDeleteBranch;
  }

  public setShouldDeleteBranch(shouldDeleteBranch: boolean): void {
    this.shouldDeleteBranch = shouldDeleteBranch;
  }

  public getCwd(): string | undefined {
    return this.cwd;
  }

  public setCwd(cwd: string | undefined): void {
    this.cwd = cwd;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--delete-branch" || token === "-d") {
      this.setShouldDeleteBranch(true);
      return;
    }
    if (token === "--branch" || token === "-b") {
      this.setBranch(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--cwd") {
      this.setCwd(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue(token));
      return;
    }
    if (!token.startsWith("-") && this.branch === undefined) {
      this.setBranch(token);
      return;
    }
    throw new Error(`Unknown option for 'xim merge': ${token}`);
  }
}
