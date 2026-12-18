import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class DoctorOptions {
  #configPath: string | undefined;
  #targetCwd: string | undefined;

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--config") {
        this.#configPath = scanner.readRequiredValue("--config");
      } else if (token === "--cwd") {
        this.#targetCwd = scanner.readRequiredValue("--cwd");
      }
    }
  }

  public static fromArgs(args: readonly string[]): DoctorOptions {
    return new DoctorOptions(args);
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }

  public get targetCwd(): string | undefined {
    return this.#targetCwd;
  }
}
