import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type {
  McpCommandConfig,
  TargetScope,
  XimConfig,
} from "../../../domain/model/setup-config.js";
import { environmentCheckService } from "../../../domain/class/workspace/environment-check-service.js";
import type { EnvironmentChecker } from "../../../domain/interface/environment-checker.js";
import type { InstallerStrategyResolver } from "../../../domain/interface/client-installer-strategy.js";
import type { CliPrompter } from "../../../domain/interface/cli-prompter.js";
import type { PromptChoice } from "../../../domain/model/interactive-prompt.js";
import { XIM_PACKAGE_NAME } from "../../../domain/model/version.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { InitOptions, type InitMcpMode } from "../options/init-options.js";
import { targetInstallPlannerService } from "../target-install-planner-service.js";

export interface InitCommandOptions {
  readonly packageRoot: string;
  readonly configLoader: ConfigLoader;
  readonly installerRegistry: InstallerStrategyResolver;
  readonly environmentChecker?: EnvironmentChecker;
  readonly prompter?: CliPrompter;
  readonly workspaceRoot?: string;
  readonly homeDir?: string;
}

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
    {
      flags: "--portable",
      description: `Use portable 'npx -y ${XIM_PACKAGE_NAME} mcp' (same as --mode npx)`,
    },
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
    this.homeDir =
      options.homeDir ?? process.env["HOME"] ?? process.env["USERPROFILE"] ?? process.cwd();
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = InitOptions.fromArgs(args);
      const effectiveWorkspaceRoot = flags.getCwd() ?? this.workspaceRoot;

      const detectedTargets = await this.runEnvironmentPrecheck();
      if (detectedTargets === null) {
        return 1;
      }

      const { config } = await this.configLoader.load(
        flags.getConfigPath(),
        effectiveWorkspaceRoot,
      );
      let scope: TargetScope = flags.getScope() ?? config.defaultScope;
      let targetNames: readonly string[] = flags.getTargets() ?? config.defaultTargets;
      let resolvedMcpMode: InitMcpMode | undefined = flags.getMcpMode();

      const isGuidedMode =
        args.length === 0 && !flags.getIsDryRun() && this.prompter?.isInteractive === true;

      if (isGuidedMode && this.prompter !== undefined) {
        const selection = await this.promptGuidedSelection(this.prompter, config, detectedTargets);
        targetNames = selection.targetNames;
        scope = selection.scope;
        resolvedMcpMode = selection.resolvedMcpMode ?? resolvedMcpMode;
      }

      const { planned, skippedDisabled } = targetInstallPlannerService.planValidatedTargets(
        config,
        targetNames,
        scope,
      );

      if (flags.getShouldInitConfig()) {
        const destinationConfigPath = await this.configLoader.writeStarterConfig(
          effectiveWorkspaceRoot,
          flags.getIsDryRun(),
        );
        const prefix = flags.getIsDryRun() ? "[dry-run] Would write" : "Created";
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
          isDryRun: flags.getIsDryRun(),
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
      const formatted = diagnosticErrorService.formatCaughtError("xim setup", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }

  private async runEnvironmentPrecheck(): Promise<readonly string[] | null> {
    if (this.environmentChecker === undefined) {
      return [];
    }
    const audit = await this.environmentChecker.audit(this.packageRoot, this.homeDir);
    process.stdout.write(`${environmentCheckService.formatEnvironmentAuditReport(audit)}\n`);
    if (!audit.isReadyForSetup) {
      const missingNames = audit.missingRequiredItems.map((item) => item.label).join(", ");
      process.stderr.write(
        `Setup aborted: missing required package(s): ${missingNames}. Install them first, then run 'xim setup' again.\n`,
      );
      return null;
    }
    return audit.detectedClientTargets;
  }

  private async promptGuidedSelection(
    prompter: CliPrompter,
    config: XimConfig,
    detectedTargets: readonly string[],
  ): Promise<{
    readonly targetNames: readonly string[];
    readonly scope: TargetScope;
    readonly resolvedMcpMode?: InitMcpMode;
  }> {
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

    const targetNames = await prompter.multiSelect({
      message: "Which AI editor(s) do you want to connect to xim?",
      choices: editorChoices,
      defaultValues: defaultEditors.length > 0 ? defaultEditors : config.defaultTargets,
    });

    const scopeSelection = await prompter.select({
      message: "Where should xim be installed?",
      choices: INSTALL_SCOPE_CHOICES,
      defaultIndex: 0,
    });

    if (scopeSelection === "project-portable") {
      return { targetNames, scope: "project", resolvedMcpMode: "npx" };
    }
    return { targetNames, scope: "global" };
  }
}
