import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ClientInstallerRegistry } from "../../adapters/installers/client-installer.registry.js";
import { JsonConfigLoader, resolveMcpServerEntry } from "../../adapters/json-config.loader.js";
import type { TargetScope } from "../../domain/config.js";
import type { CliCommand } from "../cli-command.js";

export interface InitCommandOptions {
  readonly packageRoot: string;
  readonly configLoader: JsonConfigLoader;
  readonly installerRegistry: ClientInstallerRegistry;
  readonly workspaceRoot?: string;
  readonly homeDir?: string;
}

interface ParsedInitFlags {
  readonly scope?: TargetScope;
  readonly targets?: readonly string[];
  readonly configPath?: string;
  readonly isDryRun: boolean;
  readonly shouldInitConfig: boolean;
}

function parseInitFlags(args: readonly string[]): ParsedInitFlags {
  let scope: TargetScope | undefined;
  let targets: string[] | undefined;
  let configPath: string | undefined;
  let isDryRun = false;
  let shouldInitConfig = false;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--dry-run") {
      isDryRun = true;
    } else if (token === "--init-config") {
      shouldInitConfig = true;
    } else if (token === "--scope") {
      const nextValue = args[index + 1];
      if (nextValue !== "project" && nextValue !== "global") {
        throw new Error("--scope must be 'project' or 'global'.");
      }
      scope = nextValue;
      index += 1;
    } else if (token === "--target" || token === "--targets") {
      const nextValue = args[index + 1];
      if (!nextValue) {
        throw new Error(`${token} requires a comma-separated list of target names.`);
      }
      targets = nextValue
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0);
      index += 1;
    } else if (token === "--config") {
      const nextValue = args[index + 1];
      if (!nextValue) {
        throw new Error("--config requires a file path.");
      }
      configPath = nextValue;
      index += 1;
    } else if (token === "--global") {
      scope = "global";
    } else if (token === "--project") {
      scope = "project";
    } else {
      throw new Error(`Unknown option for 'xim init': ${token}`);
    }
  }

  return { scope, targets, configPath, isDryRun, shouldInitConfig };
}

export class InitCommand implements CliCommand {
  public readonly name = "init";
  public readonly description = "Configure MCP server and front-door SKILL.md for AI clients";
  public readonly usage = "init [--scope project|global] [--target a,b] [--dry-run]";

  private readonly packageRoot: string;
  private readonly configLoader: JsonConfigLoader;
  private readonly installerRegistry: ClientInstallerRegistry;
  private readonly workspaceRoot: string;
  private readonly homeDir: string;

  public constructor(options: InitCommandOptions) {
    this.packageRoot = options.packageRoot;
    this.configLoader = options.configLoader;
    this.installerRegistry = options.installerRegistry;
    this.workspaceRoot = options.workspaceRoot ?? process.cwd();
    this.homeDir = options.homeDir ?? os.homedir();
  }

  public async execute(args: readonly string[]): Promise<number> {
    let flags: ParsedInitFlags;
    try {
      flags = parseInitFlags(args);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }

    if (flags.shouldInitConfig) {
      const templateConfigPath = path.join(this.packageRoot, "xim.config.json");
      const destinationConfigPath = path.join(this.workspaceRoot, "xim.config.json");
      const templateContent = await readFile(templateConfigPath, "utf8");
      if (!flags.isDryRun) {
        await writeFile(destinationConfigPath, templateContent, "utf8");
      }
      const prefix = flags.isDryRun ? "[dry-run] Would write" : "Created";
      process.stdout.write(`${prefix} ${destinationConfigPath}\n`);
    }

    const { config } = await this.configLoader.load(flags.configPath, this.workspaceRoot);
    const scope = flags.scope ?? config.defaultScope;
    const targetNames = flags.targets ?? config.defaultTargets;

    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const skillMarkdownContent = await readFile(skillTemplatePath, "utf8");
    const mcpEntry = resolveMcpServerEntry(config, this.packageRoot);

    for (const targetName of targetNames) {
      const targetConfig = config.targets[targetName];
      if (targetConfig === undefined) {
        process.stderr.write(
          `Unknown target '${targetName}'. Available targets: ${Object.keys(config.targets).join(", ")}\n`,
        );
        return 1;
      }
      if (!targetConfig.enabled) {
        process.stdout.write(`Skipping disabled target '${targetName}'.\n`);
        continue;
      }

      const scopedConfig = targetConfig[scope];
      if (scopedConfig === undefined) {
        process.stderr.write(
          `Target '${targetName}' does not define a '${scope}' scope in xim.config.json.\n`,
        );
        return 1;
      }

      const strategy = this.installerRegistry.resolve(scopedConfig.mode);
      const result = await strategy.install({
        targetName,
        scope,
        scopedConfig,
        serverName: config.serverName,
        mcpEntry,
        skillMarkdownContent,
        workspaceRoot: this.workspaceRoot,
        homeDir: this.homeDir,
        isDryRun: flags.isDryRun,
      });

      const header = result.isDryRun
        ? `[dry-run] Target '${result.targetName}' (${result.scope}) would write:`
        : `Configured target '${result.targetName}' (${result.scope}):`;
      process.stdout.write(`${header}\n`);
      for (const writtenPath of result.writtenPaths) {
        process.stdout.write(`  - ${writtenPath}\n`);
      }
    }

    return 0;
  }
}
