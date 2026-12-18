import type { GitWorkflowConfig } from "../setup/setup-config.model.js";
import { pathTextService } from "../shared/path-text.service.js";
import {
  BACKEND_STACK_CHOICES,
  FRONTEND_STACK_CHOICES,
  PACKAGE_MANAGERS,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type BackendStackId,
  type FriendlyStackResolution,
  type FrontendStackId,
  type FullStackLayout,
  type FullStackScaffoldPlan,
  type PackageManager,
  type ScaffoldOutcome,
  type ScaffoldPreset,
  type ScaffoldRequest,
  type ScaffoldTopology,
  type StackChoiceDefinition,
} from "./project-scaffold.model.js";

export interface ProjectScaffolder {
  scaffold(request: ScaffoldRequest): Promise<ScaffoldOutcome>;
}

export type ProjectScaffolderFactory = (workflowConfig: GitWorkflowConfig) => ProjectScaffolder;

const TOPOLOGY_SET: ReadonlySet<string> = new Set(SCAFFOLD_TOPOLOGIES);
const PACKAGE_MANAGER_SET: ReadonlySet<string> = new Set(PACKAGE_MANAGERS);
const PRESET_SET: ReadonlySet<string> = new Set(SCAFFOLD_PRESETS);

const FRONTEND_ALIAS_TO_ID: Readonly<Record<string, FrontendStackId>> = {
  react: "react",
  "react-ts": "react",
  vite: "react",
  vue: "vue",
  "vue-ts": "vue",
  vue3: "vue",
  next: "nextjs",
  nextjs: "nextjs",
  angular: "angular",
  ng: "angular",
  svelte: "svelte",
  "svelte-ts": "svelte",
};

const BACKEND_ALIAS_TO_ID: Readonly<Record<string, BackendStackId>> = {
  nest: "nestjs",
  nestjs: "nestjs",
  hono: "hono",
  api: "hono",
  spring: "spring-boot",
  "spring-boot": "spring-boot",
  java: "spring-boot",
  python: "python",
  py: "python",
  uv: "python",
  "python-uv": "python",
  fastapi: "python",
  go: "go",
  golang: "go",
  "go-mod": "go",
  rust: "rust",
  rs: "rust",
  cargo: "rust",
  "rust-cargo": "rust",
  ts: "ts",
  typescript: "ts",
  node: "ts",
  "ts-clean": "ts",
};

const FRIENDLY_STACK_MAP: Readonly<Record<string, FriendlyStackResolution>> = {
  react: { preset: "vite", template: "react-ts" },
  "react-ts": { preset: "vite", template: "react-ts" },
  vue: { preset: "vite", template: "vue-ts" },
  "vue-ts": { preset: "vite", template: "vue-ts" },
  svelte: { preset: "vite", template: "svelte-ts" },
  "svelte-ts": { preset: "vite", template: "svelte-ts" },
  vanilla: { preset: "vite", template: "vanilla-ts" },
  "vanilla-ts": { preset: "vite", template: "vanilla-ts" },
  vite: { preset: "vite", template: "react-ts" },
  next: { preset: "nextjs" },
  nextjs: { preset: "nextjs" },
  angular: { preset: "angular" },
  ng: { preset: "angular" },
  nest: { preset: "nestjs" },
  nestjs: { preset: "nestjs" },
  hono: { preset: "hono", template: "nodejs" },
  api: { preset: "hono", template: "nodejs" },
  ts: { preset: "ts-clean" },
  typescript: { preset: "ts-clean" },
  node: { preset: "ts-clean" },
  "ts-clean": { preset: "ts-clean" },
  spring: { preset: "spring-boot" },
  "spring-boot": { preset: "spring-boot" },
  java: { preset: "spring-boot" },
  python: { preset: "python-uv" },
  py: { preset: "python-uv" },
  uv: { preset: "python-uv" },
  "python-uv": { preset: "python-uv" },
  fastapi: { preset: "python-uv" },
  go: { preset: "go-mod" },
  golang: { preset: "go-mod" },
  "go-mod": { preset: "go-mod" },
  rust: { preset: "rust-cargo" },
  rs: { preset: "rust-cargo" },
  cargo: { preset: "rust-cargo" },
  "rust-cargo": { preset: "rust-cargo" },
  monorepo: { topology: "monorepo", preset: "pnpm-monorepo" },
  "pnpm-monorepo": { topology: "monorepo", preset: "pnpm-monorepo" },
  turbo: { topology: "monorepo", preset: "turborepo" },
  turborepo: { topology: "monorepo", preset: "turborepo" },
};

export class ProjectScaffoldService {
  public isScaffoldTopology(value: string): value is ScaffoldTopology {
    return TOPOLOGY_SET.has(value);
  }

  public isPackageManager(value: string): value is PackageManager {
    return PACKAGE_MANAGER_SET.has(value);
  }

  public isScaffoldPreset(value: string): value is ScaffoldPreset {
    return PRESET_SET.has(value);
  }

  public resolveFrontendChoice(rawInput: string): StackChoiceDefinition | null {
    const mappedId = FRONTEND_ALIAS_TO_ID[rawInput.trim().toLowerCase()];
    if (mappedId === undefined) {
      return null;
    }
    return FRONTEND_STACK_CHOICES.find((choice) => choice.id === mappedId) ?? null;
  }

  public resolveBackendChoice(rawInput: string): StackChoiceDefinition | null {
    const mappedId = BACKEND_ALIAS_TO_ID[rawInput.trim().toLowerCase()];
    if (mappedId === undefined) {
      return null;
    }
    return BACKEND_STACK_CHOICES.find((choice) => choice.id === mappedId) ?? null;
  }

  public buildFullStackScaffoldPlan(
    frontendRaw: string,
    backendRaw: string,
    layout: FullStackLayout = "monorepo",
  ): FullStackScaffoldPlan {
    const frontendChoice = this.resolveFrontendChoice(frontendRaw);
    if (frontendChoice === null) {
      const validFrontend = FRONTEND_STACK_CHOICES.map((choice) => choice.id).join(", ");
      throw new Error(
        `Unknown frontend framework '${frontendRaw}'. Expected one of: ${validFrontend}`,
      );
    }

    const backendChoice = this.resolveBackendChoice(backendRaw);
    if (backendChoice === null) {
      const validBackend = BACKEND_STACK_CHOICES.map((choice) => choice.id).join(", ");
      throw new Error(
        `Unknown backend framework '${backendRaw}'. Expected one of: ${validBackend}`,
      );
    }

    if (layout === "multi-repo") {
      return {
        topology: "multi-repo",
        members: [
          {
            relativePath: "web",
            preset: frontendChoice.preset,
            template: frontendChoice.template,
          },
          {
            relativePath: "api",
            preset: backendChoice.preset,
            template: backendChoice.template,
          },
        ],
      };
    }

    return {
      topology: "monorepo",
      preset: "pnpm-monorepo",
      members: [
        {
          relativePath: "apps/web",
          preset: frontendChoice.preset,
          template: frontendChoice.template,
        },
        {
          relativePath: "apps/api",
          preset: backendChoice.preset,
          template: backendChoice.template,
        },
      ],
    };
  }

  public formatAvailableStacksCatalog(projectName: string = "my-app"): string {
    const frontendList = FRONTEND_STACK_CHOICES.map(
      (choice) => `  - ${choice.id.padEnd(12)} ${choice.label}`,
    );
    const backendList = BACKEND_STACK_CHOICES.map(
      (choice) => `  - ${choice.id.padEnd(12)} ${choice.label}`,
    );

    return [
      `Choose a stack for '${projectName}' (or run 'xim create ${projectName}' in an interactive terminal):`,
      "",
      "Frontend frameworks:",
      ...frontendList,
      "",
      "Backend frameworks:",
      ...backendList,
      "",
      "Full-Stack (Frontend + Backend together):",
      `  xim create ${projectName} react+nestjs`,
      `  xim create ${projectName} vue+spring-boot`,
      `  xim create ${projectName} nextjs+python`,
      `  xim create ${projectName} --frontend react --backend go --multi-repo`,
    ].join("\n");
  }

  public resolveFriendlyStackShorthand(rawStack: string): FriendlyStackResolution | null {
    const normalized = rawStack.trim().toLowerCase();
    const mapped = FRIENDLY_STACK_MAP[normalized];
    return mapped ?? null;
  }

  public formatScaffoldReceipt(outcome: ScaffoldOutcome): string {
    if (outcome.status === "dry-run") {
      const lines: string[] = [`dry-run [${outcome.topology}] ${outcome.rootPath}`];
      for (const command of outcome.plannedCommands) {
        lines.push(`  $ ${command.binary} ${command.args.join(" ")} (cwd: ${command.cwd})`);
      }
      lines.push(
        `  files=${outcome.plannedFiles.length}, git=${outcome.plannedGitRepos.length > 0 ? outcome.plannedGitRepos.join(", ") : "none"}`,
      );
      return lines.join("\n");
    }

    const gitSummary =
      outcome.gitRepos.length > 0
        ? outcome.gitRepos
            .map(
              (repo) =>
                `${pathTextService.extractPathBaseName(repo.repoPath)}:${repo.mainBranch}->${repo.activeBranch}@${repo.shortSha}`,
            )
            .join(", ")
        : "none";

    return `ok [${outcome.topology}] ${outcome.rootPath} (commands=${outcome.executedCommands.length}, files=${outcome.createdFiles.length}, git=${gitSummary})`;
  }
}

export const projectScaffoldService = new ProjectScaffoldService();

export const isScaffoldTopology = (value: string): value is ScaffoldTopology =>
  projectScaffoldService.isScaffoldTopology(value);

export const isPackageManager = (value: string): value is PackageManager =>
  projectScaffoldService.isPackageManager(value);

export const isScaffoldPreset = (value: string): value is ScaffoldPreset =>
  projectScaffoldService.isScaffoldPreset(value);

export const resolveFrontendChoice = (rawInput: string): StackChoiceDefinition | null =>
  projectScaffoldService.resolveFrontendChoice(rawInput);

export const resolveBackendChoice = (rawInput: string): StackChoiceDefinition | null =>
  projectScaffoldService.resolveBackendChoice(rawInput);

export const buildFullStackScaffoldPlan = (
  frontendRaw: string,
  backendRaw: string,
  layout: FullStackLayout = "monorepo",
): FullStackScaffoldPlan =>
  projectScaffoldService.buildFullStackScaffoldPlan(frontendRaw, backendRaw, layout);

export const formatAvailableStacksCatalog = (projectName: string = "my-app"): string =>
  projectScaffoldService.formatAvailableStacksCatalog(projectName);

export const resolveFriendlyStackShorthand = (rawStack: string): FriendlyStackResolution | null =>
  projectScaffoldService.resolveFriendlyStackShorthand(rawStack);

export const formatScaffoldReceipt = (outcome: ScaffoldOutcome): string =>
  projectScaffoldService.formatScaffoldReceipt(outcome);
