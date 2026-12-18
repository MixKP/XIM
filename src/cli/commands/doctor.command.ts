import { access } from "node:fs/promises";
import path from "node:path";
import type { ConfigLoader } from "../../domain/config.js";
import type { KnowledgeRepositoryFactory } from "../../domain/knowledge.js";
import type { ProjectStackDetector } from "../../domain/project-stack.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

async function checkReadable(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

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

  private readonly packageRoot: string;
  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;
  private readonly stackDetector?: ProjectStackDetector;

  public constructor(
    packageRoot: string,
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
    stackDetector?: ProjectStackDetector,
  ) {
    this.packageRoot = packageRoot;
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

    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const rulesTemplatePath = path.join(this.packageRoot, "skills", "xim", "AGENTS.md");
    const distBinPath = path.join(this.packageRoot, "dist", "bin.js");
    const hasSkillTemplate = await checkReadable(skillTemplatePath);
    const hasRulesTemplate = await checkReadable(rulesTemplatePath);
    const hasDistBin = await checkReadable(distBinPath);
    const mcpEntry = this.configLoader.resolveMcpServerEntry(config);

    const lines = [
      `xim doctor (${config.serverName})`,
      `  Config source : ${configSourcePath ?? "built-in defaults"}`,
      `  MCP command   : ${mcpEntry.command} ${mcpEntry.args.join(" ")}`,
      `  Skill template: ${hasSkillTemplate ? "OK" : "MISSING"} (${skillTemplatePath})`,
      `  Router rules  : ${hasRulesTemplate ? "OK" : "MISSING"} (${rulesTemplatePath})`,
      `  Built binary  : ${hasDistBin ? "OK" : "NOT BUILT"} (${distBinPath})`,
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
    return hasSkillTemplate && hasRulesTemplate && summaries.length > 0 && errorIssues.length === 0
      ? 0
      : 1;
  }
}
