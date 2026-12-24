import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { KnowledgeRepositoryFactory } from "../../../domain/repository/knowledge-repository.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { ListOptions } from "../options/list-options.js";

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
    let options: ListOptions;
    try {
      options = ListOptions.fromArgs(args);
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim guides options", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    const { config } = await this.configLoader.load(options.getConfigPath());
    const repository = this.createKnowledgeRepository(config);
    const summaries = await repository.findSummaries({
      query: options.getQuery(),
      category: options.getCategory(),
      tag: options.getTag(),
      onlyCore: options.getIsCoreOnly(),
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
