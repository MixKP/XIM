import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class GetOptions {
  #slug: string | undefined;
  #configPath: string | undefined;
  #shouldIncludeRaw = false;
  readonly #sectionQueries: string[] = [];

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--config") {
        this.#configPath = scanner.readRequiredValue("--config");
      } else if (token === "--raw") {
        this.#shouldIncludeRaw = true;
      } else if (token === "--section" || token === "-s") {
        this.#sectionQueries.push(scanner.readRequiredValue(token));
      } else if (this.#slug === undefined) {
        this.#slug = token;
      }
    }
  }

  public static fromArgs(args: readonly string[]): GetOptions {
    return new GetOptions(args);
  }

  public get slug(): string | undefined {
    return this.#slug;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }

  public get shouldIncludeRaw(): boolean {
    return this.#shouldIncludeRaw;
  }

  public get sectionQueries(): readonly string[] {
    return this.#sectionQueries;
  }
}
