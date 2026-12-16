import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  ConfigLoader,
  McpCommandConfig,
  ScopedTargetConfig,
  TargetScope,
  XimConfig,
} from "../../domain/config.js";
import type { InstallerStrategyResolver } from "../../domain/installer.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export interface InitCommandOptions {
  readonly packageRoot: string;
  readonly configLoader: ConfigLoader;
  readonly installerRegistry: InstallerStrategyResolver;
  readonly workspaceRoot?: string;
  readonly homeDir?: string;
}

interface ParsedInitFlags {
  readonly scope?: TargetScope;
  readonly targets?: readonly string[];
  readonly configPath?: string;
  readonly mcpMode?: "local-node" | "global-bin" | "npx";
  readonly isDryRun: boolean;
  readonly shouldInitConfig: boolean;
}

interface PlannedTargetInstall {
  readonly targetName: string;
  readonly scopedConfig: ScopedTargetConfig;
}

function parseInitFlags(args: readonly string[]): ParsedInitFlags {
  let scope: TargetScope | undefined;
  let targets: string[] | undefined;
  let configPath: string | undefined;
  let mcpMode: "local-node" | "global-bin" | "npx" | undefined;
  let isDryRun = false;
  let shouldInitConfig = false;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--dry-run") {
      isDryRun = true;
    } else if (token === "--init-config") {
      shouldInitConfig = true;
    } else if (token === "--scope") {
      const nextValue = readRequiredFlagValue(args, index, "--scope");
      if (nextValue !== "project" && nextValue !== "global") {
        throw new Error("--scope must be 'project' or 'global'.");
      }
      scope = nextValue;
      index += 1;
    } else if (token === "--mode") {
      const nextValue = readRequiredFlagValue(args, index, "--mode");
      if (nextValue !== "local-node" && nextValue !== "global-bin" && nextValue !== "npx") {
        throw new Error("--mode must be 'local-node', 'global-bin', or 'npx'.");
      }
      mcpMode = nextValue;
      index += 1;
    } else if (token === "--target" || token === "--targets") {
      const nextValue = readRequiredFlagValue(args, index, token);
      targets = nextValue
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0);
      if (targets.length === 0) {
        throw new Error(`${token} requires at least one target name.`);
      }
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, "--config");
      index += 1;
    } else if (token === "--global") {
      scope = "global";
    } else if (token === "--project") {
      scope = "project";
    } else {
      throw new Error(`Unknown option for 'xim init': ${token}`);
    }
  }

  return { scope, targets, configPath, mcpMode, isDryRun, shouldInitConfig };
}

function planValidatedTargets(
  config: XimConfig,
  targetNames: readonly string[],
  scope: TargetScope,
): {
  readonly planned: readonly PlannedTargetInstall[];
  readonly skippedDisabled: readonly string[];
} {
  const planned: PlannedTargetInstall[] = [];
  const skippedDisabled: string[] = [];

  for (const targetName of targetNames) {
    const targetConfig = config.targets[targetName];
    if (targetConfig === undefined) {
      throw new Error(
        `Unknown target '${targetName}'. Available targets: ${Object.keys(config.targets).join(", ")}`,
      );
    }
    if (!targetConfig.enabled) {
      skippedDisabled.push(targetName);
      continue;
    }
    const scopedConfig = targetConfig[scope];
    if (scopedConfig === undefined) {
      throw new Error(
        `Target '${targetName}' does not define a '${scope}' scope in xim.config.json.`,
      );
    }
    planned.push({ targetName, scopedConfig });
  }

  return { planned, skippedDisabled };
}

export class InitCommand implements CliCommand {
  public readonly name = "init";
  public readonly description = "Configure MCP server and front-door SKILL.md for AI clients";
  public readonly usage =
    "init [--scope project|global] [--target a,b] [--mode local-node|global-bin|npx] [--dry-run]";

  private readonly packageRoot: string;
  private readonly configLoader: ConfigLoader;
  private readonly installerRegistry: InstallerStrategyResolver;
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
    try {
      const flags = parseInitFlags(args);
      const { config } = await this.configLoader.load(flags.configPath, this.workspaceRoot);
      const scope = flags.scope ?? config.defaultScope;
      const targetNames = flags.targets ?? config.defaultTargets;

      const { planned, skippedDisabled } = planValidatedTargets(config, targetNames, scope);

      if (flags.shouldInitConfig) {
        await this.writeStarterConfig(flags.isDryRun);
      }

      for (const skippedName of skippedDisabled) {
        process.stdout.write(`Skipping disabled target '${skippedName}'.\n`);
      }

      const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
      const skillMarkdownContent = await readFile(skillTemplatePath, "utf8");
      const routerRuleMarkdownContent = await this.readOptionalRouterRule();
      const effectiveMcpCommand: McpCommandConfig =
        flags.mcpMode !== undefined ? { mode: flags.mcpMode } : config.mcpCommand;
      const effectiveConfig: XimConfig = {
        ...config,
        mcpCommand: effectiveMcpCommand,
      };
      const mcpEntry = this.configLoader.resolveMcpServerEntry(effectiveConfig);

      for (const item of planned) {
        const strategy = this.installerRegistry.resolve(item.scopedConfig.mode);
        const result = await strategy.install({
          targetName: item.targetName,
          scope,
          scopedConfig: item.scopedConfig,
          serverName: config.serverName,
          mcpEntry,
          skillMarkdownContent,
          routerRuleMarkdownContent,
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

      if (scope === "project" && effectiveMcpCommand.mode === "local-node") {
        process.stdout.write(
          "Tip: '--mode npx' or '--mode global-bin' keeps project MCP configs portable across teammates.\n",
        );
      }

      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Error: ${message}\n`);
      return 1;
    }
  }

  private async readOptionalRouterRule(): Promise<string | undefined> {
    const ruleTemplatePath = path.join(this.packageRoot, "skills", "xim", "AGENTS.md");
    try {
      return await readFile(ruleTemplatePath, "utf8");
    } catch {
      return undefined;
    }
  }

  private async writeStarterConfig(isDryRun: boolean): Promise<void> {
    const templateConfigPath = path.join(this.packageRoot, "xim.config.json");
    const destinationConfigPath = path.join(this.workspaceRoot, "xim.config.json");
    const templateContent = await readFile(templateConfigPath, "utf8");
    if (!isDryRun) {
      await writeFile(destinationConfigPath, templateContent, "utf8");
    }
    const prefix = isDryRun ? "[dry-run] Would write" : "Created";
    process.stdout.write(`${prefix} ${destinationConfigPath}\n`);
  }
}
