import type { ConfigLoader } from "../../domain/config.js";
import type { KnowledgeRepositoryFactory } from "../../domain/knowledge.js";
import type { ProjectStackDetector } from "../../domain/project-stack.js";
import { RecommendPatternTool } from "../../mcp/tools/recommend-pattern.tool.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class RecommendCommand implements CliCommand {
  public readonly name = "recommend";
  public readonly description =
    "Recommend stack-filtered architecture, GoF patterns, and idioms for a task or code smell";
  public readonly usage =
    "recommend <task-or-smell> [--cwd <dir>] [--lang <l>] [--framework <f>] [--excerpts]";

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
    let taskParts: string[] = [];
    let cwd: string | undefined;
    let language: string | undefined;
    let framework: string | undefined;
    let limit: number | undefined;
    let shouldIncludeExcerpts = false;
    let configPath: string | undefined;

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--cwd") {
          cwd = readRequiredFlagValue(args, index, "--cwd");
          index += 1;
        } else if (token === "--lang" || token === "--language") {
          language = readRequiredFlagValue(args, index, token);
          index += 1;
        } else if (token === "--framework") {
          framework = readRequiredFlagValue(args, index, "--framework");
          index += 1;
        } else if (token === "--limit") {
          const rawLimit = readRequiredFlagValue(args, index, "--limit");
          const parsedLimit = Number.parseInt(rawLimit, 10);
          if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 8) {
            throw new Error("--limit must be an integer between 1 and 8.");
          }
          limit = parsedLimit;
          index += 1;
        } else if (token === "--excerpts") {
          shouldIncludeExcerpts = true;
        } else if (token === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        } else if (token !== undefined) {
          taskParts = [...taskParts, token];
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    const taskOrSmell = taskParts.join(" ").trim();
    if (taskOrSmell.length === 0) {
      process.stderr.write(`Usage: xim ${this.usage}\n`);
      return 1;
    }

    const workspaceRoot = cwd ?? process.cwd();
    const { config } = await this.configLoader.load(configPath, workspaceRoot);
    const repository = this.createKnowledgeRepository(config);
    const tool = new RecommendPatternTool(repository, this.stackDetector);
    const response = await tool.execute({
      taskOrSmell,
      cwd: workspaceRoot,
      language,
      framework,
      limit,
      includeExcerpts: shouldIncludeExcerpts,
    });

    const text = response.content[0]?.text ?? "";
    process.stdout.write(`${text}\n`);
    return response.isError === true ? 1 : 0;
  }
}
