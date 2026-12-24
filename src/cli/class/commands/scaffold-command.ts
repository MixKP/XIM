import {
  BACKEND_STACK_CHOICES,
  FRIENDLY_STACK_NAMES,
  FRONTEND_STACK_CHOICES,
  type FullStackLayout,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../../domain/model/project-scaffold.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { projectScaffoldService } from "../../../domain/class/workspace/project-scaffold-service.js";
import type { ProjectScaffolderFactory } from "../../../domain/interface/project-scaffolder.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliPrompter } from "../../../domain/interface/cli-prompter.js";
import type { PromptChoice } from "../../../domain/model/interactive-prompt.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { ScaffoldOptions } from "../options/scaffold-options.js";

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
      const flags = ScaffoldOptions.fromArgs(args);
      const isInteractive = this.prompter?.isInteractive === true;

      let projectName = flags.getProjectName();
      if (projectName === undefined) {
        if (!isInteractive || this.prompter === undefined) {
          process.stderr.write(
            `${projectScaffoldService.formatAvailableStacksCatalog("my-app")}\n`,
          );
          return 1;
        }
        projectName = await this.prompter.inputText({
          message: "Project name (lowercase kebab-case, e.g. my-app)",
          defaultValue: "my-app",
        });
      }

      let topology: ScaffoldTopology = flags.getTopology();
      let preset: ScaffoldPreset | undefined = flags.getPreset();
      let template: string | undefined = flags.getTemplate();
      let members: readonly ScaffoldMemberSpec[] = flags.getMembers();
      const requestedFrontend = flags.getFrontend();
      const requestedBackend = flags.getBackend();

      if (requestedFrontend !== undefined && requestedBackend !== undefined) {
        const layout: FullStackLayout = topology === "multi-repo" ? "multi-repo" : "monorepo";
        const fullStackPlan = projectScaffoldService.buildFullStackScaffoldPlan(
          requestedFrontend,
          requestedBackend,
          layout,
        );
        topology = fullStackPlan.topology;
        preset = fullStackPlan.preset;
        members = fullStackPlan.members;
      } else if (requestedFrontend !== undefined) {
        const feChoice = projectScaffoldService.resolveFrontendChoice(requestedFrontend);
        if (feChoice === null) {
          throw new Error(
            `Unknown frontend framework '${requestedFrontend}'. Expected: ${FRONTEND_STACK_CHOICES.map((item) => item.id).join(", ")}`,
          );
        }
        preset = feChoice.preset;
        template = template ?? feChoice.template;
      } else if (requestedBackend !== undefined) {
        const beChoice = projectScaffoldService.resolveBackendChoice(requestedBackend);
        if (beChoice === null) {
          throw new Error(
            `Unknown backend framework '${requestedBackend}'. Expected: ${BACKEND_STACK_CHOICES.map((item) => item.id).join(", ")}`,
          );
        }
        preset = beChoice.preset;
        template = template ?? beChoice.template;
      } else if (topology === "single-repo" && preset === undefined && members.length === 0) {
        if (!isInteractive || this.prompter === undefined) {
          process.stderr.write(
            `${projectScaffoldService.formatAvailableStacksCatalog(projectName)}\n`,
          );
          return 1;
        }

        const guidedSelection = await this.runInteractiveStackWizard(projectName, this.prompter);
        topology = guidedSelection.topology;
        preset = guidedSelection.preset;
        template = guidedSelection.template;
        members = guidedSelection.members;
      }

      const parentDir = flags.getParentDir() ?? process.cwd();
      const { config } = await this.configLoader.load(flags.getConfigPath(), parentDir);
      const scaffolder = this.createProjectScaffolder(config.gitWorkflow);

      const outcome = await scaffolder.scaffold({
        projectName,
        parentDir,
        topology,
        preset,
        template,
        packageManager: flags.getPackageManager(),
        moduleName: flags.getModuleName(),
        members: members.length > 0 ? members : undefined,
        shouldSkipInstall: flags.getShouldSkipInstall(),
        shouldInitGit: flags.getShouldInitGit(),
        isDryRun: flags.getIsDryRun(),
      });

      process.stdout.write(`${projectScaffoldService.formatScaffoldReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim create", error);
      process.stderr.write(`${formatted}\n`);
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
      const resolved = projectScaffoldService.resolveFrontendChoice(frontendId);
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
      const resolved = projectScaffoldService.resolveBackendChoice(backendId);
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

    return projectScaffoldService.buildFullStackScaffoldPlan(frontendId, backendId, layout);
  }
}
