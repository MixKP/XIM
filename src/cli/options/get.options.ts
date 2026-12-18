import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export class GetOptions extends BaseCliOptions {
  private slug: string | undefined;
  private configPath: string | undefined;
  private shouldIncludeRaw = false;
  private readonly sectionQueries: string[] = [];

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): GetOptions {
    return new GetOptions(args);
  }

  public getSlug(): string | undefined {
    return this.slug;
  }

  public setSlug(slug: string | undefined): void {
    this.slug = slug;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  public getShouldIncludeRaw(): boolean {
    return this.shouldIncludeRaw;
  }

  public setShouldIncludeRaw(shouldIncludeRaw: boolean): void {
    this.shouldIncludeRaw = shouldIncludeRaw;
  }

  public getSectionQueries(): readonly string[] {
    return this.sectionQueries;
  }

  public setSectionQueries(queries: readonly string[]): void {
    this.sectionQueries.splice(0, this.sectionQueries.length, ...queries);
  }

  public addSectionQuery(query: string): void {
    this.sectionQueries.push(query);
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue("--config"));
      return;
    }
    if (token === "--raw") {
      this.setShouldIncludeRaw(true);
      return;
    }
    if (token === "--section" || token === "-s") {
      this.addSectionQuery(scanner.readRequiredValue(token));
      return;
    }
    if (this.slug === undefined) {
      this.setSlug(token);
    }
  }
}
