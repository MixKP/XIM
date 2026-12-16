import type { ConfigLoader } from "../../domain/config.js";
import type { KnowledgeRepositoryFactory } from "../../domain/knowledge.js";
import { extractMarkdownSections } from "../../domain/markdown-section.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class GetCommand implements CliCommand {
  public readonly name = "get";
  public readonly description = "Print full or section-filtered markdown of a knowledge playbook";
  public readonly usage = "get <slug> [--section <heading>] [--config <path>]";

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
    let slug: string | undefined;
    let configPath: string | undefined;
    const sectionQueries: string[] = [];

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        } else if (token === "--section" || token === "-s") {
          sectionQueries.push(readRequiredFlagValue(args, index, token));
          index += 1;
        } else if (slug === undefined && token !== undefined) {
          slug = token;
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    if (!slug) {
      process.stderr.write("Usage: xim get <slug>\n");
      return 1;
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = this.createKnowledgeRepository(config);
    const entry = await repository.findBySlug(slug);

    if (entry === null) {
      const available = await repository.findSummaries();
      const slugs = available.map((summary) => summary.slug).join(", ");
      process.stderr.write(`Playbook '${slug}' not found. Available: ${slugs}\n`);
      return 1;
    }

    if (sectionQueries.length > 0) {
      const extracted = extractMarkdownSections(entry.content, sectionQueries);
      if (extracted.matchedMarkdown.length === 0) {
        const headingsHint =
          extracted.availableHeadings.length > 0
            ? ` Available sections: ${extracted.availableHeadings.join(", ")}`
            : "";
        process.stderr.write(
          `No sections matched [${sectionQueries.join(", ")}] in '${slug}'.${headingsHint}\n`,
        );
        return 1;
      }
      process.stdout.write(`${extracted.matchedMarkdown}\n`);
      return 0;
    }

    process.stdout.write(`${entry.rawMarkdown.trimEnd()}\n`);
    return 0;
  }
}
