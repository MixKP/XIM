import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class VerifyOptions {
  #shouldCheckStagedOnly = false;
  #targetCwd: string | undefined;

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--staged") {
        this.#shouldCheckStagedOnly = true;
      } else if (token === "--cwd") {
        this.#targetCwd = scanner.readRequiredValue("--cwd");
      } else {
        throw new Error(`Unknown option for 'xim verify': ${token}`);
      }
    }
  }

  public static fromArgs(args: readonly string[]): VerifyOptions {
    return new VerifyOptions(args);
  }

  public get shouldCheckStagedOnly(): boolean {
    return this.#shouldCheckStagedOnly;
  }

  public get targetCwd(): string | undefined {
    return this.#targetCwd;
  }
}
