import {
  BACKEND_STACK_CHOICES,
  buildFullStackScaffoldPlan,
  formatAvailableStacksCatalog,
  formatScaffoldReceipt,
  FRIENDLY_STACK_NAMES,
  FRONTEND_STACK_CHOICES,
  isPackageManager,
  isScaffoldPreset,
  isScaffoldTopology,
  PACKAGE_MANAGERS,
  resolveBackendChoice,
  resolveFriendlyStackShorthand,
  resolveFrontendChoice,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type FullStackLayout,
  type PackageManager,
  type ProjectScaffolderFactory,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../domain/scaffold/project-scaffold.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliPrompter, PromptChoice } from "../../domain/setup/interactive-prompt.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

const PROJECT_MODE_CHOICES: readonly PromptChoice<
  "fullstack" | "frontend" | "backend" | "ts-clean"
>[] = [
  {
    value: "fullstack",
    label: "Full-Stack (Frontend + Backend)",
    hint: "apps/web + apps/api together",
  },
  {
    value: "frontend",
    label: "Frontend only",
    hint: "React, Vue 3, Next.js, Angular, Svelte",
  },
  {
    value: "backend",
    label: "Backend / API only",
    hint: "NestJS, Hono, Spring Boot, Python, Go, Rust, TS",
  },
  {
    value: "ts-clean",
    label: "Clean TypeScript library / CLI",
    hint: "strict ESLint + Prettier + Hexagonal starter",
  },
];

const FULLSTACK_LAYOUT_CHOICES: readonly PromptChoice<"monorepo" | "multi-repo">[] = [
  {
    value: "monorepo",
    label: "Monorepo — single Git repo (apps/web + apps/api)",
    hint: "recommended",
  },
  {
    value: "multi-repo",
    label: "Multi-repo — independent Git repos (web/ + api/)",
  },
];

const FRONTEND_PROMPT_CHOICES: readonly PromptChoice<string>[] = FRONTEND_STACK_CHOICES.map(
  (choice) => ({
    value: choice.id,
    label: choice.label,
  }),
);

const BACKEND_PROMPT_CHOICES: readonly PromptChoice<string>[] = BACKEND_STACK_CHOICES.map(
  (choice) => ({
    value: choice.id,
    label: choice.label,
  }),
);

interface ParsedScaffoldFlags {
  readonly projectName?: string;
  readonly topology: ScaffoldTopology;
  readonly hasExplicitTopology: boolean;
  readonly preset?: ScaffoldPreset;
  readonly template?: string;
  readonly frontend?: string;
  readonly backend?: string;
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
  let frontend: string | undefined;
  let backend: string | undefined;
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
    } else if (token === "--multi-repo") {
      topology = "multi-repo";
      hasExplicitTopology = true;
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
    } else if (token === "--frontend" || token === "--fe") {
      frontend = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--backend" || token === "--be") {
      backend = readRequiredFlagValue(args, index, token);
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
    if (positionalStack.includes("+")) {
      const [feRaw, beRaw, ...extra] = positionalStack.split("+");
      if (!feRaw || !beRaw || extra.length > 0) {
        throw new Error(
          `Invalid full-stack expression '${positionalStack}'. Expected '<frontend>+<backend>' (e.g. 'react+nestjs').`,
        );
      }
      frontend = frontend ?? feRaw;
      backend = backend ?? beRaw;
    } else {
      const resolved = resolveFriendlyStackShorthand(positionalStack);
      if (resolved === null) {
        throw new Error(
          `Unknown stack '${positionalStack}'. Try one of: ${FRIENDLY_STACK_NAMES.join(", ")} or '<frontend>+<backend>' (e.g. react+nestjs).`,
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
  }

  return {
    projectName,
    topology,
    hasExplicitTopology,
    preset,
    template,
    frontend,
    backend,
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
  public readonly summary = "create <name> [stack|fe+be]";
  public readonly description =
    "Create a Frontend, Backend, or Full-Stack project via official CLIs";
  public readonly usage =
    "create [name] [stack|frontend+backend] [--frontend <fe>] [--backend <be>] [--multi-repo] [--pm <pm>] [--install] [--dry-run]";
  public readonly options = [
    { flags: "[name]", description: "Lowercase kebab-case project name (prompted if omitted)" },
    {
      flags: "[stack|fe+be]",
      description: `Single stack (${FRIENDLY_STACK_NAMES.join(", ")}) or Full-Stack like 'react+nestjs'`,
    },
    {
      flags: "--frontend, --fe <fw>",
      description: "Frontend framework: react, vue, nextjs, angular, svelte",
    },
    {
      flags: "--backend, --be <fw>",
      description: "Backend framework: nestjs, hono, spring-boot, python, go, rust, ts",
    },
    { flags: "--multi-repo", description: "Use separate Git repos (web/ + api/) for Full-Stack" },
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
    "xim create my-app",
    "xim create my-app react+nestjs",
    "xim create my-app vue+spring-boot --multi-repo",
    "xim create my-app react --pm pnpm",
    "xim create my-api go",
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createProjectScaffolder: ProjectScaffolderFactory;
  private readonly prompter?: CliPrompter;

  public constructor(
    configLoader: ConfigLoader,
    createProjectScaffolder: ProjectScaffolderFactory,
    prompter?: CliPrompter,
  ) {
    this.configLoader = configLoader;
    this.createProjectScaffolder = createProjectScaffolder;
    this.prompter = prompter;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = parseScaffoldFlags(args);
      const isInteractive = this.prompter?.isInteractive === true;

      let projectName = flags.projectName;
      if (projectName === undefined) {
        if (!isInteractive || this.prompter === undefined) {
          process.stderr.write(`${formatAvailableStacksCatalog("my-app")}\n`);
          return 1;
        }
        projectName = await this.prompter.inputText({
          message: "Project name (lowercase kebab-case, e.g. my-app)",
          defaultValue: "my-app",
        });
      }

      let topology: ScaffoldTopology = flags.topology;
      let preset: ScaffoldPreset | undefined = flags.preset;
      let template: string | undefined = flags.template;
      let members: readonly ScaffoldMemberSpec[] = flags.members;

      if (flags.frontend !== undefined && flags.backend !== undefined) {
        const layout: FullStackLayout = topology === "multi-repo" ? "multi-repo" : "monorepo";
        const fullStackPlan = buildFullStackScaffoldPlan(flags.frontend, flags.backend, layout);
        topology = fullStackPlan.topology;
        preset = fullStackPlan.preset;
        members = fullStackPlan.members;
      } else if (flags.frontend !== undefined) {
        const feChoice = resolveFrontendChoice(flags.frontend);
        if (feChoice === null) {
          throw new Error(
            `Unknown frontend framework '${flags.frontend}'. Expected: ${FRONTEND_STACK_CHOICES.map((item) => item.id).join(", ")}`,
          );
        }
        preset = feChoice.preset;
        template = template ?? feChoice.template;
      } else if (flags.backend !== undefined) {
        const beChoice = resolveBackendChoice(flags.backend);
        if (beChoice === null) {
          throw new Error(
            `Unknown backend framework '${flags.backend}'. Expected: ${BACKEND_STACK_CHOICES.map((item) => item.id).join(", ")}`,
          );
        }
        preset = beChoice.preset;
        template = template ?? beChoice.template;
      } else if (topology === "single-repo" && preset === undefined && members.length === 0) {
        if (!isInteractive || this.prompter === undefined) {
          process.stderr.write(`${formatAvailableStacksCatalog(projectName)}\n`);
          return 1;
        }

        const guidedSelection = await this.runInteractiveStackWizard(projectName, this.prompter);
        topology = guidedSelection.topology;
        preset = guidedSelection.preset;
        template = guidedSelection.template;
        members = guidedSelection.members;
      }

      const parentDir = flags.parentDir ?? process.cwd();
      const { config } = await this.configLoader.load(flags.configPath, parentDir);
      const scaffolder = this.createProjectScaffolder(config.gitWorkflow);

      const outcome = await scaffolder.scaffold({
        projectName,
        parentDir,
        topology,
        preset,
        template,
        packageManager: flags.packageManager,
        moduleName: flags.moduleName,
        members: members.length > 0 ? members : undefined,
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

  private async runInteractiveStackWizard(
    projectName: string,
    prompter: CliPrompter,
  ): Promise<{
    readonly topology: ScaffoldTopology;
    readonly preset?: ScaffoldPreset;
    readonly template?: string;
    readonly members: readonly ScaffoldMemberSpec[];
  }> {
    const projectMode = await prompter.select({
      message: `What kind of project should '${projectName}' be?`,
      choices: PROJECT_MODE_CHOICES,
      defaultIndex: 0,
    });

    if (projectMode === "ts-clean") {
      return { topology: "single-repo", preset: "ts-clean", members: [] };
    }

    if (projectMode === "frontend") {
      const frontendId = await prompter.select({
        message: "Choose Frontend framework:",
        choices: FRONTEND_PROMPT_CHOICES,
        defaultIndex: 0,
      });
      const resolved = resolveFrontendChoice(frontendId);
      if (resolved === null) {
        throw new Error(`Unknown frontend framework '${frontendId}'.`);
      }
      return {
        topology: "single-repo",
        preset: resolved.preset,
        template: resolved.template,
        members: [],
      };
    }

    if (projectMode === "backend") {
      const backendId = await prompter.select({
        message: "Choose Backend framework:",
        choices: BACKEND_PROMPT_CHOICES,
        defaultIndex: 0,
      });
      const resolved = resolveBackendChoice(backendId);
      if (resolved === null) {
        throw new Error(`Unknown backend framework '${backendId}'.`);
      }
      return {
        topology: "single-repo",
        preset: resolved.preset,
        template: resolved.template,
        members: [],
      };
    }

    const frontendId = await prompter.select({
      message: "Choose Frontend framework:",
      choices: FRONTEND_PROMPT_CHOICES,
      defaultIndex: 0,
    });

    const backendId = await prompter.select({
      message: "Choose Backend framework:",
      choices: BACKEND_PROMPT_CHOICES,
      defaultIndex: 0,
    });

    const layout = await prompter.select({
      message: "Choose Full-Stack repository layout:",
      choices: FULLSTACK_LAYOUT_CHOICES,
      defaultIndex: 0,
    });

    return buildFullStackScaffoldPlan(frontendId, backendId, layout);
  }
}
