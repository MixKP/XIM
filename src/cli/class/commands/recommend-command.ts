import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { KnowledgeRepositoryFactory } from "../../../domain/repository/knowledge-repository.js";
import { patternRecommendationService } from "../../../domain/class/knowledge/pattern-recommendation-service.js";
import type { ProjectStackDetector } from "../../../domain/interface/project-stack-detector.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { RecommendOptions } from "../options/recommend-options.js";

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
      const formatted = diagnosticErrorService.formatCaughtError("xim ask options", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    if (options.getTaskOrSmell().length === 0) {
      process.stderr.write(`Usage: xim ${this.usage}\n`);
      return 1;
    }

    const workspaceRoot = options.getCwd() ?? process.cwd();
    const { config } = await this.configLoader.load(options.getConfigPath(), workspaceRoot);
    const repository = this.createKnowledgeRepository(config);
    const reportText = await patternRecommendationService.buildPatternRecommendationReport(
      {
        taskOrSmell: options.getTaskOrSmell(),
        cwd: workspaceRoot,
        language: options.getLanguage(),
        framework: options.getFramework(),
        limit: options.getLimit(),
        includeExcerpts: options.getShouldIncludeExcerpts(),
      },
      repository,
      this.stackDetector,
    );

    process.stdout.write(`${reportText}\n`);
    return 0;
  }
}
