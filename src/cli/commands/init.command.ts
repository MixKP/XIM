import type {
  ConfigLoader,
  McpCommandConfig,
  ScopedTargetConfig,
  TargetScope,
  XimConfig,
} from "../../domain/setup/config.js";
import {
  formatEnvironmentAuditReport,
  type EnvironmentChecker,
} from "../../domain/setup/environment-check.js";
import type { InstallerStrategyResolver } from "../../domain/setup/installer.js";
import type { CliPrompter, PromptChoice } from "../../domain/setup/interactive-prompt.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export interface InitCommandOptions {
  readonly packageRoot: string;
  readonly configLoader: ConfigLoader;
  readonly installerRegistry: InstallerStrategyResolver;
  readonly environmentChecker?: EnvironmentChecker;
  readonly prompter?: CliPrompter;
  readonly workspaceRoot?: string;
  readonly homeDir?: string;
}

interface ParsedInitFlags {
  readonly scope?: TargetScope;
  readonly targets?: readonly string[];
  readonly configPath?: string;
  readonly mcpMode?: "local-node" | "global-bin" | "npx";
  readonly cwd?: string;
  readonly isDryRun: boolean;
  readonly shouldInitConfig: boolean;
}

interface PlannedTargetInstall {
  readonly targetName: string;
  readonly scopedConfig: ScopedTargetConfig;
}

const TARGET_NAME_ALIASES: Readonly<Record<string, string>> = {
  agy: "antigravity",
  claude: "claude-code",
};

const INSTALL_SCOPE_CHOICES: readonly PromptChoice<"project-portable" | "global">[] = [
  {
    value: "project-portable",
    label: "This project (portable npx)",
    hint: "recommended for team Git repos",
  },
  {
    value: "global",
    label: "Global (all projects on this machine)",
    hint: "personal machine setup",
  },
];

function resolveDefaultHomeDir(): string {
  return process.env["HOME"] ?? process.env["USERPROFILE"] ?? process.cwd();
}

function normalizeTargetName(rawTarget: string): string {
  const trimmed = rawTarget.trim().toLowerCase();
  return TARGET_NAME_ALIASES[trimmed] ?? trimmed;
}

function parseInitFlags(args: readonly string[]): ParsedInitFlags {
  let scope: TargetScope | undefined;
  const targets: string[] = [];
  let configPath: string | undefined;
  let mcpMode: "local-node" | "global-bin" | "npx" | undefined;
  let cwd: string | undefined;
  let isDryRun = false;
  let shouldInitConfig = false;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--dry-run") {
      isDryRun = true;
    } else if (token === "--init-config") {
      shouldInitConfig = true;
    } else if (token === "--portable") {
      mcpMode = "npx";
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
      const parsedTargets = nextValue
        .split(",")
        .map(normalizeTargetName)
        .filter((entry) => entry.length > 0);
      if (parsedTargets.length === 0) {
        throw new Error(`${token} requires at least one target name.`);
      }
      targets.push(...parsedTargets);
      index += 1;
    } else if (token === "--cwd") {
      cwd = readRequiredFlagValue(args, index, "--cwd");
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, "--config");
      index += 1;
    } else if (token === "--global" || token === "global") {
      scope = "global";
    } else if (token === "--project" || token === "project") {
      scope = "project";
    } else if (token !== undefined && !token.startsWith("-")) {
      const positionalTargets = token
        .split(",")
        .map(normalizeTargetName)
        .filter((entry) => entry.length > 0);
      targets.push(...positionalTargets);
    } else {
      throw new Error(`Unknown option for 'xim setup': ${token}`);
    }
  }

  return {
    scope,
    targets: targets.length > 0 ? Array.from(new Set(targets)) : undefined,
    configPath,
    mcpMode,
    cwd,
    isDryRun,
    shouldInitConfig,
  };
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
  public readonly name = "setup";
  public readonly aliases = ["init"] as const;
  public readonly group = "setup" as const;
  public readonly summary = "setup [client] [--portable]";
  public readonly description = "Connect xim MCP server and rules to your AI editor";
  public readonly usage =
    "setup [antigravity|claude|cursor|windsurf] [--global|--project] [--portable] [--dry-run]";
  public readonly options = [
    {
      flags: "[client]",
      description: "Target editor(s): antigravity (agy), claude, cursor, windsurf",
    },
    {
      flags: "--global, --project",
      description: "Install globally for all projects or in current project",
    },
    { flags: "--portable", description: "Use portable 'npx -y xim mcp' (same as --mode npx)" },
    { flags: "--mode <mode>", description: "MCP command mode: local-node, global-bin, or npx" },
    { flags: "--dry-run", description: "Preview files without writing to disk" },
    { flags: "--init-config", description: "Create a local xim.config.json in workspace root" },
  ] as const;
  public readonly examples = [
    "xim setup",
    "xim setup cursor --portable",
    "xim setup claude windsurf --global",
    "xim init --target antigravity --dry-run",
  ] as const;

  private readonly packageRoot: string;
  private readonly configLoader: ConfigLoader;
  private readonly installerRegistry: InstallerStrategyResolver;
  private readonly environmentChecker?: EnvironmentChecker;
  private readonly prompter?: CliPrompter;
  private readonly workspaceRoot: string;
  private readonly homeDir: string;

  public constructor(options: InitCommandOptions) {
    this.packageRoot = options.packageRoot;
    this.configLoader = options.configLoader;
    this.installerRegistry = options.installerRegistry;
    this.environmentChecker = options.environmentChecker;
    this.prompter = options.prompter;
    this.workspaceRoot = options.workspaceRoot ?? process.cwd();
    this.homeDir = options.homeDir ?? resolveDefaultHomeDir();
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = parseInitFlags(args);
      const effectiveWorkspaceRoot = flags.cwd ?? this.workspaceRoot;

      let detectedTargets: readonly string[] = [];
      if (this.environmentChecker !== undefined) {
        const audit = await this.environmentChecker.audit(this.packageRoot, this.homeDir);
        process.stdout.write(`${formatEnvironmentAuditReport(audit)}\n`);
        if (!audit.isReadyForSetup) {
          const missingNames = audit.missingRequiredItems.map((item) => item.label).join(", ");
          process.stderr.write(
            `Setup aborted: missing required package(s): ${missingNames}. Install them first, then run 'xim setup' again.\n`,
          );
          return 1;
        }
        detectedTargets = audit.detectedClientTargets;
      }

      const { config } = await this.configLoader.load(flags.configPath, effectiveWorkspaceRoot);
      let scope: TargetScope = flags.scope ?? config.defaultScope;
      let targetNames: readonly string[] = flags.targets ?? config.defaultTargets;
      let resolvedMcpMode: "local-node" | "global-bin" | "npx" | undefined = flags.mcpMode;

      const isGuidedMode =
        args.length === 0 && !flags.isDryRun && this.prompter?.isInteractive === true;

      if (isGuidedMode && this.prompter !== undefined) {
        const enabledTargets = Object.entries(config.targets)
          .filter(([, targetConfig]) => targetConfig.enabled)
          .map(([targetName]) => targetName);
        const detectedSet = new Set(detectedTargets);
        const editorChoices: PromptChoice<string>[] = enabledTargets.map((targetName) => ({
          value: targetName,
          label: targetName,
          hint: detectedSet.has(targetName) ? "detected on this machine" : undefined,
        }));
        const defaultEditors =
          detectedTargets.length > 0
            ? detectedTargets.filter((name) => enabledTargets.includes(name))
            : config.defaultTargets;

        targetNames = await this.prompter.multiSelect({
          message: "Which AI editor(s) do you want to connect to xim?",
          choices: editorChoices,
          defaultValues: defaultEditors.length > 0 ? defaultEditors : config.defaultTargets,
        });

        const scopeSelection = await this.prompter.select({
          message: "Where should xim be installed?",
          choices: INSTALL_SCOPE_CHOICES,
          defaultIndex: 0,
        });

        if (scopeSelection === "project-portable") {
          scope = "project";
          resolvedMcpMode = "npx";
        } else {
          scope = "global";
        }
      }

      const { planned, skippedDisabled } = planValidatedTargets(config, targetNames, scope);

      if (flags.shouldInitConfig) {
        const destinationConfigPath = await this.configLoader.writeStarterConfig(
          effectiveWorkspaceRoot,
          flags.isDryRun,
        );
        const prefix = flags.isDryRun ? "[dry-run] Would write" : "Created";
        process.stdout.write(`${prefix} ${destinationConfigPath}\n`);
      }

      for (const skippedName of skippedDisabled) {
        process.stdout.write(`Skipping disabled target '${skippedName}'.\n`);
      }

      const { skillMarkdownContent, routerRuleMarkdownContent } =
        await this.configLoader.readPackageTemplates();
      const effectiveMcpCommand: McpCommandConfig =
        resolvedMcpMode !== undefined ? { mode: resolvedMcpMode } : config.mcpCommand;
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
          workspaceRoot: effectiveWorkspaceRoot,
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
}
