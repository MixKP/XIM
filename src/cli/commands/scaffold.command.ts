import type { ConfigLoader } from "../../domain/config.js";
import {
  formatScaffoldReceipt,
  FRIENDLY_STACK_NAMES,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  PACKAGE_MANAGERS,
  resolveFriendlyStackShorthand,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type PackageManager,
  type ProjectScaffolderFactory,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../domain/project-scaffold.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

interface ParsedScaffoldFlags {
  readonly projectName: string;
  readonly topology: ScaffoldTopology;
  readonly preset?: ScaffoldPreset;
  readonly template?: string;
  readonly packageManager: PackageManager;
  readonly moduleName?: string;
  readonly members: readonly ScaffoldMemberSpec[];
  readonly shouldSkipInstall: boolean;
  readonly shouldInitGit: boolean;
  readonly isDryRun: boolean;
  readonly parentDir?: string;
  readonly configPath?: string;
}

function parseMemberFlag(rawSpec: string): ScaffoldMemberSpec {
  const parts = rawSpec.split(":");
  const relativePath = parts[0]?.trim() ?? "";
  const rawPreset = parts[1]?.trim() ?? "";
  const rawTemplate = parts[2]?.trim();

  if (relativePath.length === 0 || !isScaffoldPreset(rawPreset)) {
    throw new Error(
      `Invalid --member '${rawSpec}'. Expected '<relativePath>:<preset>[:<template>]' with preset in: ${SCAFFOLD_PRESETS.join(", ")}.`,
    );
  }

  return {
    relativePath,
    preset: rawPreset,
    template: rawTemplate !== undefined && rawTemplate.length > 0 ? rawTemplate : undefined,
  };
}

function parseScaffoldFlags(args: readonly string[]): ParsedScaffoldFlags {
  let projectName: string | undefined;
  let topology: ScaffoldTopology = "single-repo";
  let hasExplicitTopology = false;
  let preset: ScaffoldPreset | undefined;
  let template: string | undefined;
  let packageManager: PackageManager = "npm";
  let moduleName: string | undefined;
  const members: ScaffoldMemberSpec[] = [];
  let shouldSkipInstall = true;
  let shouldInitGit = true;
  let isDryRun = false;
  let parentDir: string | undefined;
  let configPath: string | undefined;
  const positionalArgs: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--install") {
      shouldSkipInstall = false;
    } else if (token === "--no-git") {
      shouldInitGit = false;
    } else if (token === "--dry-run") {
      isDryRun = true;
    } else if (token === "--name" || token === "-n") {
      projectName = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--topology") {
      const value = readRequiredFlagValue(args, index, token);
      if (!isScaffoldTopology(value)) {
        throw new Error(`--topology must be one of: ${SCAFFOLD_TOPOLOGIES.join(", ")}`);
      }
      topology = value;
      hasExplicitTopology = true;
      index += 1;
    } else if (token === "--preset" || token === "-p") {
      const value = readRequiredFlagValue(args, index, token);
      if (!isScaffoldPreset(value)) {
        throw new Error(`--preset must be one of: ${SCAFFOLD_PRESETS.join(", ")}`);
      }
      preset = value;
      index += 1;
    } else if (token === "--template" || token === "-t") {
      template = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--pm") {
      const value = readRequiredFlagValue(args, index, token);
      if (!isPackageManager(value)) {
        throw new Error(`--pm must be one of: ${PACKAGE_MANAGERS.join(", ")}`);
      }
      packageManager = value;
      index += 1;
    } else if (token === "--module") {
      moduleName = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--member") {
      members.push(parseMemberFlag(readRequiredFlagValue(args, index, token)));
      index += 1;
    } else if (token === "--cwd") {
      parentDir = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token !== undefined && !token.startsWith("-")) {
      positionalArgs.push(token);
    } else {
      throw new Error(`Unknown option for 'xim create': ${token}`);
    }
  }

  let positionalStack: string | undefined;
  if (projectName === undefined && positionalArgs.length > 0) {
    projectName = positionalArgs[0];
    positionalStack = positionalArgs[1];
  } else if (positionalArgs.length > 0) {
    positionalStack = positionalArgs[0];
  }

  if (positionalStack !== undefined) {
    const resolved = resolveFriendlyStackShorthand(positionalStack);
    if (resolved === null) {
      throw new Error(
        `Unknown stack '${positionalStack}'. Try one of: ${FRIENDLY_STACK_NAMES.join(", ")}`,
      );
    }
    if (preset === undefined) {
      preset = resolved.preset;
    }
    if (template === undefined && resolved.template !== undefined) {
      template = resolved.template;
    }
    if (!hasExplicitTopology && resolved.topology !== undefined) {
      topology = resolved.topology;
    }
  }

  if (!projectName) {
    throw new Error(
      `Project name is required. Example: xim create my-app react (stacks: ${FRIENDLY_STACK_NAMES.join(", ")})`,
    );
  }

  if (topology === "single-repo" && preset === undefined) {
    preset = "ts-clean";
  }

  return {
    projectName,
    topology,
    preset,
    template,
    packageManager,
    moduleName,
    members,
    shouldSkipInstall,
    shouldInitGit,
    isDryRun,
    parentDir,
    configPath,
  };
}

export class ScaffoldCommand implements CliCommand {
  public readonly name = "create";
  public readonly aliases = ["new", "scaffold"] as const;
  public readonly group = "setup" as const;
  public readonly summary = "create <name> [stack]";
  public readonly description = "Create a new project using official CLIs and main -> dev Git";
  public readonly usage = "create <name> [stack] [--pm npm|pnpm|yarn|bun] [--install] [--dry-run]";
  public readonly options = [
    { flags: "<name>", description: "Lowercase kebab-case project name (or --name <kebab>)" },
    {
      flags: "[stack]",
      description: `Quick stack: ${FRIENDLY_STACK_NAMES.join(", ")} (defaults to ts)`,
    },
    { flags: "--pm <manager>", description: "Package manager: npm (default), pnpm, yarn, bun" },
    { flags: "--install", description: "Run dependency install immediately after creating files" },
    { flags: "--no-git", description: "Skip automatic main -> dev Git initialization" },
    { flags: "--dry-run", description: "Preview exact commands and files without writing disk" },
    {
      flags: "--topology <type>",
      description: "single-repo, monorepo, monorepo-member, or multi-repo",
    },
    { flags: "--member <spec>", description: "Add workspace member as path:preset[:template]" },
  ] as const;
  public readonly examples = [
    "xim create my-app react",
    "xim create my-app vue --pm pnpm",
    "xim create my-api nestjs",
    "xim create my-service go",
    "xim create workspace monorepo --member apps/web:vite:react-ts --member apps/api:nestjs",
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createProjectScaffolder: ProjectScaffolderFactory;

  public constructor(
    configLoader: ConfigLoader,
    createProjectScaffolder: ProjectScaffolderFactory,
  ) {
    this.configLoader = configLoader;
    this.createProjectScaffolder = createProjectScaffolder;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = parseScaffoldFlags(args);
      const parentDir = flags.parentDir ?? process.cwd();
      const { config } = await this.configLoader.load(flags.configPath, parentDir);
      const scaffolder = this.createProjectScaffolder(config.gitWorkflow);

      const outcome = await scaffolder.scaffold({
        projectName: flags.projectName,
        parentDir,
        topology: flags.topology,
        preset: flags.preset,
        template: flags.template,
        packageManager: flags.packageManager,
        moduleName: flags.moduleName,
        members: flags.members.length > 0 ? flags.members : undefined,
        shouldSkipInstall: flags.shouldSkipInstall,
        shouldInitGit: flags.shouldInitGit,
        isDryRun: flags.isDryRun,
      });

      process.stdout.write(`${formatScaffoldReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}
