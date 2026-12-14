import { access } from "node:fs/promises";
import path from "node:path";
import { JsonConfigLoader, resolveMcpServerEntry } from "../../adapters/json-config.loader.js";
import { MarkdownKnowledgeRepository } from "../../adapters/markdown-knowledge.repository.js";
import type { CliCommand } from "../cli-command.js";

async function pathExists(targetPath: string): Promise<boolean> {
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
  private readonly configLoader: JsonConfigLoader;

  public constructor(packageRoot: string, configLoader: JsonConfigLoader) {
    this.packageRoot = packageRoot;
    this.configLoader = configLoader;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let configPath: string | undefined;
    for (let index = 0; index < args.length; index += 1) {
      if (args[index] === "--config") {
        configPath = args[index + 1];
        index += 1;
      }
    }

    const { config, configSourcePath } = await this.configLoader.load(configPath);
    const repository = new MarkdownKnowledgeRepository(config.knowledgeDirs);
    const summaries = await repository.findSummaries();
    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const distBinPath = path.join(this.packageRoot, "dist", "bin.js");

    const hasSkillTemplate = await pathExists(skillTemplatePath);
    const hasDistBin = await pathExists(distBinPath);
    const mcpEntry = resolveMcpServerEntry(config, this.packageRoot);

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
