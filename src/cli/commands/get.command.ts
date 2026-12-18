import type { KnowledgeRepositoryFactory } from "../../domain/knowledge/knowledge.js";
import { extractMarkdownSections } from "../../domain/knowledge/markdown-section.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class GetCommand implements CliCommand {
  public readonly name = "read";
  public readonly aliases = ["get"] as const;
  public readonly group = "guides" as const;
  public readonly summary = "read <guide> [--section <topic>]";
  public readonly description =
    "Read a playbook or specific section (supports short names like 'vue')";
  public readonly usage = "read <guide> [--section <heading>] [--raw] [--config <path>]";
  public readonly options = [
    { flags: "--section, -s <topic>", description: "Show only matching markdown section(s)" },
    { flags: "--raw", description: "Include raw YAML frontmatter metadata" },
    { flags: "--config <path>", description: "Use a custom xim.config.json file" },
  ] as const;
  public readonly examples = [
    "xim read typescript",
    'xim read typescript --section "Discriminated Unions"',
    "xim read naming",
    "xim get git-workflow --raw",
  ] as const;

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
    let shouldIncludeRaw = false;
    const sectionQueries: string[] = [];

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        } else if (token === "--raw") {
          shouldIncludeRaw = true;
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

    const output = shouldIncludeRaw ? entry.rawMarkdown.trimEnd() : entry.content.trimEnd();
    process.stdout.write(`${output}\n`);
    return 0;
  }
}
