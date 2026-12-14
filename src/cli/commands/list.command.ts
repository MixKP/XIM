import { JsonConfigLoader } from "../../adapters/json-config.loader.js";
import { MarkdownKnowledgeRepository } from "../../adapters/markdown-knowledge.repository.js";
import type { CliCommand } from "../cli-command.js";

export class ListCommand implements CliCommand {
  public readonly name = "list";
  public readonly description = "List or search available xim knowledge playbooks";
  public readonly usage = "list [query] [--core] [--tag <tag>]";

  private readonly configLoader: JsonConfigLoader;

  public constructor(configLoader: JsonConfigLoader) {
    this.configLoader = configLoader;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let queryParts: string[] = [];
    let isCoreOnly = false;
    let tag: string | undefined;
    let configPath: string | undefined;

    for (let index = 0; index < args.length; index += 1) {
      const token = args[index];
      if (token === "--core") {
        isCoreOnly = true;
      } else if (token === "--tag") {
        tag = args[index + 1];
        index += 1;
      } else if (token === "--config") {
        configPath = args[index + 1];
        index += 1;
      } else if (token !== undefined) {
        queryParts = [...queryParts, token];
      }
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = new MarkdownKnowledgeRepository(config.knowledgeDirs);
    const queryText = queryParts.join(" ").trim();
    const summaries = await repository.findSummaries({
      query: queryText.length > 0 ? queryText : undefined,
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
