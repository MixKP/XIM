import { isKnowledgeCategory } from "../../domain/knowledge/knowledge.service.js";
import {
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
} from "../../domain/knowledge/knowledge.model.js";
import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

export class ListOptions extends BaseCliOptions {
  private queryText: string | undefined;
  private isCoreOnly = false;
  private category: KnowledgeCategory | undefined;
  private tag: string | undefined;
  private configPath: string | undefined;
  private readonly queryParts: string[] = [];

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): ListOptions {
    return new ListOptions(args);
  }

  public getQuery(): string | undefined {
    return this.queryText;
  }

  public setQuery(query: string | undefined): void {
    const trimmed = query?.trim();
    this.queryText = trimmed !== undefined && trimmed.length > 0 ? trimmed : undefined;
  }

  public getIsCoreOnly(): boolean {
    return this.isCoreOnly;
  }

  public setIsCoreOnly(isCoreOnly: boolean): void {
    this.isCoreOnly = isCoreOnly;
  }

  public getCategory(): KnowledgeCategory | undefined {
    return this.category;
  }

  public setCategory(category: string | undefined): void {
    if (category !== undefined && !isKnowledgeCategory(category)) {
      throw new Error(`--category must be one of: ${KNOWLEDGE_CATEGORIES.join(", ")}`);
    }
    this.category = category;
  }

  public getTag(): string | undefined {
    return this.tag;
  }

  public setTag(tag: string | undefined): void {
    this.tag = tag;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--core") {
      this.setIsCoreOnly(true);
      return;
    }
    if (token === "--category") {
      this.setCategory(scanner.readRequiredValue("--category"));
      return;
    }
    if (token === "--tag") {
      this.setTag(scanner.readRequiredValue("--tag"));
      return;
    }
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue("--config"));
      return;
    }
    this.queryParts.push(token);
  }

  protected override finalize(): void {
    if (this.queryParts.length > 0) {
      this.setQuery(this.queryParts.join(" "));
    }
  }
}
