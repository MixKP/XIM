import type { CliArgScanner } from "../cli-arg-scanner.js";
import { BaseCliOptions } from "./base-cli-options.js";

export class ScanOptions extends BaseCliOptions {
  private targetCwd: string | undefined;
  private targetPaths: readonly string[] = [];
  private shouldIncludeTests = false;
  private shouldFailOnMedium = false;

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): ScanOptions {
    return new ScanOptions(args);
  }

  public getTargetCwd(): string | undefined {
    return this.targetCwd;
  }

  public setTargetCwd(targetCwd: string | undefined): void {
    this.targetCwd = targetCwd;
  }

  public getTargetPaths(): readonly string[] {
    return this.targetPaths;
  }

  public setTargetPaths(targetPaths: readonly string[]): void {
    this.targetPaths = targetPaths;
  }

  public getShouldIncludeTests(): boolean {
    return this.shouldIncludeTests;
  }

  public setShouldIncludeTests(shouldIncludeTests: boolean): void {
    this.shouldIncludeTests = shouldIncludeTests;
  }

  public getShouldFailOnMedium(): boolean {
    return this.shouldFailOnMedium;
  }

  public setShouldFailOnMedium(shouldFailOnMedium: boolean): void {
    this.shouldFailOnMedium = shouldFailOnMedium;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--cwd") {
      this.setTargetCwd(scanner.readRequiredValue("--cwd"));
      return;
    }
    if (token === "--include-tests") {
      this.setShouldIncludeTests(true);
      return;
    }
    if (token === "--strict") {
      this.setShouldFailOnMedium(true);
      return;
    }
    if (!token.startsWith("-")) {
      this.setTargetPaths([...this.targetPaths, token]);
      return;
    }
    throw new Error(`Unknown option for 'xim scan': ${token}`);
  }
}
