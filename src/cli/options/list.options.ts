import {
  isKnowledgeCategory,
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
} from "../../domain/knowledge/knowledge.js";
import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class ListOptions {
  readonly #queryText: string | undefined;
  #isCoreOnly = false;
  #category: KnowledgeCategory | undefined;
  #tag: string | undefined;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    const queryParts: string[] = [];
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--core") {
        this.#isCoreOnly = true;
      } else if (token === "--category") {
        const rawCategory = scanner.readRequiredValue("--category");
        if (!isKnowledgeCategory(rawCategory)) {
          throw new Error(`--category must be one of: ${KNOWLEDGE_CATEGORIES.join(", ")}`);
        }
        this.#category = rawCategory;
      } else if (token === "--tag") {
        this.#tag = scanner.readRequiredValue("--tag");
      } else if (token === "--config") {
        this.#configPath = scanner.readRequiredValue("--config");
      } else {
        queryParts.push(token);
      }
    }

    const joined = queryParts.join(" ").trim();
    this.#queryText = joined.length > 0 ? joined : undefined;
  }

  public static fromArgs(args: readonly string[]): ListOptions {
    return new ListOptions(args);
  }

  public get query(): string | undefined {
    return this.#queryText;
  }

  public get isCoreOnly(): boolean {
    return this.#isCoreOnly;
  }

  public get category(): KnowledgeCategory | undefined {
    return this.#category;
  }

  public get tag(): string | undefined {
    return this.#tag;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
