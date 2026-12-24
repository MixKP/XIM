import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { KnowledgeRepositoryFactory } from "../../../domain/repository/knowledge-repository.js";
import { markdownSectionService } from "../../../domain/class/knowledge/markdown-section-service.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { GetOptions } from "../options/get-options.js";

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
    let options: GetOptions;
    try {
      options = GetOptions.fromArgs(args);
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim read options", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    const slug = options.getSlug();
    if (!slug) {
      process.stderr.write("Usage: xim get <slug>\n");
      return 1;
    }

    const { config } = await this.configLoader.load(options.getConfigPath());
    const repository = this.createKnowledgeRepository(config);
    const entries = await repository.findManyBySlugs([slug]);

    if (entries.length === 0) {
      const available = await repository.findSummaries();
      const slugs = available.map((summary) => summary.slug).join(", ");
      process.stderr.write(`Playbook '${slug}' not found. Available: ${slugs}\n`);
      return 1;
    }

    const sectionQueries = options.getSectionQueries();
    if (sectionQueries.length > 0) {
      const extractedList = entries.map((entry) =>
        markdownSectionService.extractMarkdownSections(entry.content, sectionQueries),
      );
      const matchedBlocks = extractedList
        .map((extracted) => extracted.matchedMarkdown)
        .filter((markdown) => markdown.length > 0);
      if (matchedBlocks.length === 0) {
        const availableHeadings = Array.from(
          new Set(extractedList.flatMap((extracted) => extracted.availableHeadings)),
        );
        const headingsHint =
          availableHeadings.length > 0
            ? ` Available sections: ${availableHeadings.join(", ")}`
            : "";
        process.stderr.write(
          `No sections matched [${sectionQueries.join(", ")}] in '${slug}'.${headingsHint}\n`,
        );
        return 1;
      }
      process.stdout.write(`${matchedBlocks.join("\n\n---\n\n")}\n`);
      return 0;
    }

    const output = entries
      .map((entry) =>
        options.getShouldIncludeRaw() ? entry.rawMarkdown.trimEnd() : entry.content.trimEnd(),
      )
      .join("\n\n---\n\n");
    process.stdout.write(`${output}\n`);
    return 0;
  }
}
