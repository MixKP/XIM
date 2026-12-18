import type { KnowledgeRepositoryFactory } from "../../domain/knowledge/knowledge.js";
import type { ProjectStackDetector } from "../../domain/knowledge/project-stack.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class DoctorCommand implements CliCommand {
  public readonly name = "doctor";
  public readonly aliases = ["status"] as const;
  public readonly group = "setup" as const;
  public readonly summary = "doctor [--cwd <dir>]";
  public readonly description = "Check xim config, playbook health, stack detection, and build";
  public readonly usage = "doctor [--cwd <dir>] [--config <path>]";
  public readonly options = [
    { flags: "--cwd <dir>", description: "Project folder to inspect for stack detection" },
    { flags: "--config <path>", description: "Use a custom xim.config.json file" },
  ] as const;
  public readonly examples = ["xim doctor", "xim status --cwd ./my-app"] as const;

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
    let configPath: string | undefined;
    let targetCwd: string | undefined;

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        } else if (token === "--cwd") {
          targetCwd = readRequiredFlagValue(args, index, "--cwd");
          index += 1;
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    const workspaceRoot = targetCwd ?? process.cwd();
    const { config, configSourcePath } = await this.configLoader.load(configPath, workspaceRoot);
    const repository = this.createKnowledgeRepository(config);
    const summaries = await repository.findSummaries();
    const auditIssues = await repository.auditHealth();
    const errorIssues = auditIssues.filter((issue) => issue.severity === "error");

    const assets = await this.configLoader.inspectPackageAssets();
    const mcpEntry = this.configLoader.resolveMcpServerEntry(config);

    const lines = [
      `xim doctor (${config.serverName})`,
      `  Config source : ${configSourcePath ?? "built-in defaults"}`,
      `  MCP command   : ${mcpEntry.command} ${mcpEntry.args.join(" ")}`,
      `  Skill template: ${assets.hasSkillTemplate ? "OK" : "MISSING"} (${assets.skillTemplatePath})`,
      `  Router rules  : ${assets.hasRulesTemplate ? "OK" : "MISSING"} (${assets.rulesTemplatePath})`,
      `  Built binary  : ${assets.hasDistBin ? "OK" : "NOT BUILT"} (${assets.distBinPath})`,
      `  Knowledge dirs: ${config.knowledgeDirs.join(", ")}`,
      `  Playbooks     : ${summaries.length} loaded (${summaries.map((item) => item.slug).join(", ")})`,
      `  Health audit  : ${errorIssues.length === 0 ? "OK (0 issues)" : `FAILED (${errorIssues.length} error(s))`}`,
      `  Targets       : ${Object.keys(config.targets).join(", ")} (default: ${config.defaultTargets.join(", ")} @ ${config.defaultScope})`,
    ];

    if (this.stackDetector !== undefined) {
      const detected = await this.stackDetector.detect(workspaceRoot);
      const langsText =
        detected.languageSlugs.length > 0 ? detected.languageSlugs.join(", ") : "none";
      const frameworksText =
        detected.frameworkSlugs.length > 0 ? detected.frameworkSlugs.join(", ") : "none";
      lines.push(`  Active stack  : languages=[${langsText}] frameworks=[${frameworksText}]`);
    }

    for (const issue of auditIssues) {
      lines.push(`  [${issue.severity}] ${issue.slug}: ${issue.message}`);
    }

    process.stdout.write(`${lines.join("\n")}\n`);
    return assets.hasSkillTemplate &&
      assets.hasRulesTemplate &&
      summaries.length > 0 &&
      errorIssues.length === 0
      ? 0
      : 1;
  }
}
