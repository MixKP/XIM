import type { KnowledgeRepositoryFactory } from "../../domain/knowledge/knowledge.js";
import type { ProjectStackDetector } from "../../domain/knowledge/project-stack.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import { RecommendPatternTool } from "../../mcp/tools/recommend-pattern.tool.js";
import type { CliCommand } from "../cli-command.js";
import { RecommendOptions } from "../options/recommend.options.js";

export class RecommendCommand implements CliCommand {
  public readonly name = "ask";
  public readonly aliases = ["recommend"] as const;
  public readonly group = "guides" as const;
  public readonly summary = "ask <question> [--full]";
  public readonly description = "Get stack-aware architecture, design pattern, and YAGNI advice";
  public readonly usage =
    "ask <question-or-smell> [--full] [--lang <lang>] [--framework <fw>] [--cwd <dir>]";
  public readonly options = [
    { flags: "--full, --excerpts", description: "Include matching playbook excerpts inline" },
    {
      flags: "--lang <language>",
      description: "Filter by language (e.g. ts, python, go, java, rust)",
    },
    {
      flags: "--framework <fw>",
      description: "Filter by framework (e.g. react, vue, nestjs, spring)",
    },
    { flags: "--limit <1-8>", description: "Maximum number of recommendations (default 4)" },
    { flags: "--cwd <dir>", description: "Project folder for automatic stack detection" },
  ] as const;
  public readonly examples = [
    'xim ask "multiple payment providers without giant switch"',
    'xim ask "vue store reactivity" --full',
    'xim recommend "tdd feature workflow" --cwd ./my-app',
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;
  private readonly stackDetector?: ProjectStackDetector;

  public constructor(
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
    stackDetector?: ProjectStackDetector,
  ) {
    this.configLoader = configLoader;
    this.createKnowledgeRepository = createKnowledgeRepository;
    this.stackDetector = stackDetector;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let options: RecommendOptions;
    try {
      options = RecommendOptions.fromArgs(args);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    if (options.getTaskOrSmell().length === 0) {
      process.stderr.write(`Usage: xim ${this.usage}\n`);
      return 1;
    }

    const workspaceRoot = options.getCwd() ?? process.cwd();
    const { config } = await this.configLoader.load(options.getConfigPath(), workspaceRoot);
    const repository = this.createKnowledgeRepository(config);
    const tool = new RecommendPatternTool(repository, this.stackDetector);
    const response = await tool.execute({
      taskOrSmell: options.getTaskOrSmell(),
      cwd: workspaceRoot,
      language: options.getLanguage(),
      framework: options.getFramework(),
      limit: options.getLimit(),
      includeExcerpts: options.getShouldIncludeExcerpts(),
    });

    const text = response.content[0]?.text ?? "";
    process.stdout.write(`${text}\n`);
    return response.isError === true ? 1 : 0;
  }
}
