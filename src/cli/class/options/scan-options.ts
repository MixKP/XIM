import type { CodeScanFailure } from "../../../domain/model/code-scan.js";
import type { CliArgScanner } from "../cli-arg-scanner.js";
import { BaseCliOptions } from "./base-cli-options.js";

export type ScanOptionsParseOutcome =
  | { readonly ok: true; readonly options: ScanOptions }
  | { readonly ok: false; readonly failure: CodeScanFailure };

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

  public static tryFromArgs(args: readonly string[]): ScanOptionsParseOutcome {
    const options = new ScanOptions([]);
    for (let idx = 0; idx < args.length; idx += 1) {
      const token = args[idx] ?? "";
      if (token === "--cwd") {
        const nextValue = args[idx + 1];
        if (nextValue === undefined || nextValue.trim().length === 0 || nextValue.startsWith("-")) {
          return {
            ok: false,
            failure: {
              status: "failed",
              code: "invalid-option",
              location: "CLI option '--cwd'",
              reason: "Option '--cwd' requires a directory path value.",
              hint: "Provide a directory path after '--cwd', e.g. 'xim scan --cwd ./my-app'.",
            },
          };
        }
        options.setTargetCwd(nextValue);
        idx += 1;
        continue;
      }
      if (token === "--include-tests") {
        options.setShouldIncludeTests(true);
        continue;
      }
      if (token === "--strict") {
        options.setShouldFailOnMedium(true);
        continue;
      }
      if (!token.startsWith("-")) {
        options.setTargetPaths([...options.getTargetPaths(), token]);
        continue;
      }
      return {
        ok: false,
        failure: {
          status: "failed",
          code: "invalid-option",
          location: `CLI argument '${token}'`,
          reason: `Unknown option '${token}' for 'xim scan'.`,
          hint: "Use supported options (--cwd <dir>, --include-tests, --strict) or run 'xim help scan'.",
        },
      };
    }
    return { ok: true, options };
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
