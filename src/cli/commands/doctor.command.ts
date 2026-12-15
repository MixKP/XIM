import { access } from "node:fs/promises";
import path from "node:path";
import type { ConfigLoader } from "../../domain/config.js";
import type { KnowledgeRepositoryFactory } from "../../domain/knowledge.js";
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
  public readonly description = "Verify xim config, knowledge playbooks, skill template, and build";
  public readonly usage = "doctor [--config <path>]";

  private readonly packageRoot: string;
  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;

  public constructor(
    packageRoot: string,
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
  ) {
    this.packageRoot = packageRoot;
    this.configLoader = configLoader;
    this.createKnowledgeRepository = createKnowledgeRepository;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let configPath: string | undefined;
    try {
      for (let index = 0; index < args.length; index += 1) {
        if (args[index] === "--config") {
          configPath = readRequiredFlagValue(args, index, "--config");
          index += 1;
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    const { config, configSourcePath } = await this.configLoader.load(configPath);
    const repository = this.createKnowledgeRepository(config);
    const summaries = await repository.findSummaries();
    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const distBinPath = path.join(this.packageRoot, "dist", "bin.js");

    const hasSkillTemplate = await checkReadable(skillTemplatePath);
    const hasDistBin = await checkReadable(distBinPath);
    const mcpEntry = this.configLoader.resolveMcpServerEntry(config);

    const lines = [
      `xim doctor (${config.serverName})`,
      `  Config source : ${configSourcePath ?? "built-in defaults"}`,
      `  MCP command   : ${mcpEntry.command} ${mcpEntry.args.join(" ")}`,
      `  Skill template: ${hasSkillTemplate ? "OK" : "MISSING"} (${skillTemplatePath})`,
      `  Built binary  : ${hasDistBin ? "OK" : "NOT BUILT"} (${distBinPath})`,
      `  Knowledge dirs: ${config.knowledgeDirs.join(", ")}`,
      `  Playbooks     : ${summaries.length} loaded (${summaries.map((item) => item.slug).join(", ")})`,
      `  Targets       : ${Object.keys(config.targets).join(", ")} (default: ${config.defaultTargets.join(", ")} @ ${config.defaultScope})`,
    ];

    process.stdout.write(`${lines.join("\n")}\n`);
    return hasSkillTemplate && summaries.length > 0 ? 0 : 1;
  }
}
