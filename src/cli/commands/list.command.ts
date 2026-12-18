import {
  isKnowledgeCategory,
  KNOWLEDGE_CATEGORIES,
  type KnowledgeCategory,
  type KnowledgeRepositoryFactory,
} from "../../domain/knowledge/knowledge.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class ListCommand implements CliCommand {
  public readonly name = "guides";
  public readonly aliases = ["list"] as const;
  public readonly group = "guides" as const;
  public readonly summary = "guides [search] [--core]";
  public readonly description = "Browse or search software engineering playbooks";
  public readonly usage = "guides [search] [--core] [--category <cat>] [--tag <tag>]";
  public readonly options = [
    { flags: "--core", description: "Show only foundational core playbooks" },
    {
      flags: "--category <cat>",
      description: "Filter by category (architecture, language, framework, ...)",
    },
    { flags: "--tag <tag>", description: "Filter by exact tag" },
  ] as const;
  public readonly examples = ["xim guides", "xim guides --core", "xim guides vue"] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;

  public constructor(
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
  ) {
    this.configLoader = configLoader;
    this.createKnowledgeRepository = createKnowledgeRepository;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let queryParts: string[] = [];
    let isCoreOnly = false;
    let category: KnowledgeCategory | undefined;
    let tag: string | undefined;
    let configPath: string | undefined;

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--core") {
          isCoreOnly = true;
        } else if (token === "--category") {
          const rawCategory = readRequiredFlagValue(args, index, "--category");
          if (!isKnowledgeCategory(rawCategory)) {
            throw new Error(`--category must be one of: ${KNOWLEDGE_CATEGORIES.join(", ")}`);
          }
          category = rawCategory;
          index += 1;
        } else if (token === "--tag") {
          tag = readRequiredFlagValue(args, index, "--tag");
          index += 1;
        } else if (token === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        } else if (token !== undefined) {
          queryParts = [...queryParts, token];
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = this.createKnowledgeRepository(config);
    const queryText = queryParts.join(" ").trim();
    const summaries = await repository.findSummaries({
      query: queryText.length > 0 ? queryText : undefined,
      category,
      tag,
      onlyCore: isCoreOnly,
    });

    if (summaries.length === 0) {
      process.stdout.write("No matching playbooks found.\n");
      return 0;
    }

    for (const summary of summaries) {
      const coreLabel = summary.isCore ? "[core]" : "[guide]";
      const tagsLabel = summary.tags.length > 0 ? ` (${summary.tags.join(", ")})` : "";
      process.stdout.write(`${coreLabel} ${summary.slug}${tagsLabel}\n`);
      if (summary.summary.length > 0) {
        process.stdout.write(`       ${summary.summary}\n`);
      }
    }

    return 0;
  }
}
