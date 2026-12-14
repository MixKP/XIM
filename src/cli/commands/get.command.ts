import { JsonConfigLoader } from "../../adapters/json-config.loader.js";
import { MarkdownKnowledgeRepository } from "../../adapters/markdown-knowledge.repository.js";
import type { CliCommand } from "../cli-command.js";

export class GetCommand implements CliCommand {
  public readonly name = "get";
  public readonly description = "Print full markdown content of a knowledge playbook";
  public readonly usage = "get <slug> [--config <path>]";

  private readonly configLoader: JsonConfigLoader;

  public constructor(configLoader: JsonConfigLoader) {
    this.configLoader = configLoader;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let slug: string | undefined;
    let configPath: string | undefined;

    for (let index = 0; index < args.length; index += 1) {
      const token = args[index];
      if (token === "--config") {
        configPath = args[index + 1];
        index += 1;
      } else if (slug === undefined && token !== undefined) {
        slug = token;
      }
    }

    if (!slug) {
      process.stderr.write("Usage: xim get <slug>\n");
      return 1;
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = new MarkdownKnowledgeRepository(config.knowledgeDirs);
    const entry = await repository.findBySlug(slug);

    if (entry === null) {
      const available = await repository.findSummaries();
      const slugs = available.map((summary) => summary.slug).join(", ");
      process.stderr.write(`Playbook '${slug}' not found. Available: ${slugs}\n`);
      return 1;
    }

    process.stdout.write(`${entry.rawMarkdown.trimEnd()}\n`);
    return 0;
  }
}
