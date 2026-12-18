import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class McpOptions {
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--config") {
        this.#configPath = scanner.readRequiredValue("--config");
      }
    }
  }

  public static fromArgs(args: readonly string[]): McpOptions {
    return new McpOptions(args);
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
