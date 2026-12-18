import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

const MIN_LIMIT = 1;
const MAX_LIMIT = 8;

export class RecommendOptions extends BaseCliOptions {
  private taskOrSmell = "";
  private cwd: string | undefined;
  private language: string | undefined;
  private framework: string | undefined;
  private limit: number | undefined;
  private shouldIncludeExcerpts = false;
  private configPath: string | undefined;
  private readonly taskParts: string[] = [];

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): RecommendOptions {
    return new RecommendOptions(args);
  }

  public getTaskOrSmell(): string {
    return this.taskOrSmell;
  }

  public setTaskOrSmell(taskOrSmell: string): void {
    this.taskOrSmell = taskOrSmell.trim();
  }

  public getCwd(): string | undefined {
    return this.cwd;
  }

  public setCwd(cwd: string | undefined): void {
    this.cwd = cwd;
  }

  public getLanguage(): string | undefined {
    return this.language;
  }

  public setLanguage(language: string | undefined): void {
    this.language = language;
  }

  public getFramework(): string | undefined {
    return this.framework;
  }

  public setFramework(framework: string | undefined): void {
    this.framework = framework;
  }

  public getLimit(): number | undefined {
    return this.limit;
  }

  public setLimit(limit: number | undefined): void {
    if (
      limit !== undefined &&
      (!Number.isInteger(limit) || limit < MIN_LIMIT || limit > MAX_LIMIT)
    ) {
      throw new Error("--limit must be an integer between 1 and 8.");
    }
    this.limit = limit;
  }

  public getShouldIncludeExcerpts(): boolean {
    return this.shouldIncludeExcerpts;
  }

  public setShouldIncludeExcerpts(shouldIncludeExcerpts: boolean): void {
    this.shouldIncludeExcerpts = shouldIncludeExcerpts;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--cwd") {
      this.setCwd(scanner.readRequiredValue("--cwd"));
      return;
    }
    if (token === "--lang" || token === "--language") {
      this.setLanguage(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--framework") {
      this.setFramework(scanner.readRequiredValue("--framework"));
      return;
    }
    if (token === "--limit") {
      this.setLimit(scanner.readParsedInteger("--limit"));
      return;
    }
    if (token === "--excerpts" || token === "--full") {
      this.setShouldIncludeExcerpts(true);
      return;
    }
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue("--config"));
      return;
    }
    this.taskParts.push(token);
  }

  protected override finalize(): void {
    if (this.taskParts.length > 0) {
      this.setTaskOrSmell(this.taskParts.join(" "));
    }
  }
}
