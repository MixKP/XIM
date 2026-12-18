import { CliArgScanner } from "../shared/cli-arg-scanner.js";

const MIN_LIMIT = 1;
const MAX_LIMIT = 8;

export class RecommendOptions {
  readonly #taskOrSmell: string;
  #cwd: string | undefined;
  #language: string | undefined;
  #framework: string | undefined;
  #limit: number | undefined;
  #shouldIncludeExcerpts = false;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    const taskParts: string[] = [];
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--cwd") {
        this.#cwd = scanner.readRequiredValue("--cwd");
      } else if (token === "--lang" || token === "--language") {
        this.#language = scanner.readRequiredValue(token);
      } else if (token === "--framework") {
        this.#framework = scanner.readRequiredValue("--framework");
      } else if (token === "--limit") {
        this.#limit = scanner.readIntInRange(
          "--limit",
          MIN_LIMIT,
          MAX_LIMIT,
          "--limit must be an integer between 1 and 8.",
        );
      } else if (token === "--excerpts" || token === "--full") {
        this.#shouldIncludeExcerpts = true;
      } else if (token === "--config") {
        this.#configPath = scanner.readRequiredValue("--config");
      } else {
        taskParts.push(token);
      }
    }

    this.#taskOrSmell = taskParts.join(" ").trim();
  }

  public static fromArgs(args: readonly string[]): RecommendOptions {
    return new RecommendOptions(args);
  }

  public get taskOrSmell(): string {
    return this.#taskOrSmell;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get language(): string | undefined {
    return this.#language;
  }

  public get framework(): string | undefined {
    return this.#framework;
  }

  public get limit(): number | undefined {
    return this.#limit;
  }

  public get shouldIncludeExcerpts(): boolean {
    return this.#shouldIncludeExcerpts;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
