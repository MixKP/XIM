import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { KnowledgeRepositoryFactory } from "../../../domain/repository/knowledge-repository.js";
import type { ProjectStackDetector } from "../../../domain/interface/project-stack-detector.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { DoctorOptions } from "../options/doctor-options.js";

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
    let options: DoctorOptions;
    try {
      options = DoctorOptions.fromArgs(args);
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim doctor options", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    const workspaceRoot = options.getTargetCwd() ?? process.cwd();
    const { config, configSourcePath } = await this.configLoader.load(
      options.getConfigPath(),
      workspaceRoot,
    );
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
      `  Built binary  : ${assets.hasDistMain ? "OK" : "NOT BUILT"} (${assets.distMainPath})`,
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
