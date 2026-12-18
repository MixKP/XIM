import type { GitWorkflowConfig } from "./config.js";

export const SCAFFOLD_TOPOLOGIES = [
  "single-repo",
  "monorepo",
  "monorepo-member",
  "multi-repo",
] as const;

export type ScaffoldTopology = (typeof SCAFFOLD_TOPOLOGIES)[number];

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const;

export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

export const SCAFFOLD_PRESETS = [
  "vite",
  "nextjs",
  "angular",
  "nestjs",
  "hono",
  "turborepo",
  "pnpm-monorepo",
  "ts-clean",
  "spring-boot",
  "python-uv",
  "go-mod",
  "rust-cargo",
] as const;

export type ScaffoldPreset = (typeof SCAFFOLD_PRESETS)[number];

export const VITE_TEMPLATES = [
  "vanilla",
  "vanilla-ts",
  "vue",
  "vue-ts",
  "react",
  "react-ts",
  "react-swc",
  "react-swc-ts",
  "preact",
  "preact-ts",
  "lit",
  "lit-ts",
  "svelte",
  "svelte-ts",
  "solid",
  "solid-ts",
  "qwik",
  "qwik-ts",
] as const;

export type ViteTemplate = (typeof VITE_TEMPLATES)[number];

export const HONO_TEMPLATES = [
  "nodejs",
  "bun",
  "cloudflare-workers",
  "cloudflare-pages",
  "vercel",
  "aws-lambda",
  "deno",
] as const;

export type HonoTemplate = (typeof HONO_TEMPLATES)[number];

const TOPOLOGY_SET: ReadonlySet<string> = new Set(SCAFFOLD_TOPOLOGIES);
const PACKAGE_MANAGER_SET: ReadonlySet<string> = new Set(PACKAGE_MANAGERS);
const PRESET_SET: ReadonlySet<string> = new Set(SCAFFOLD_PRESETS);

export function isScaffoldTopology(value: string): value is ScaffoldTopology {
  return TOPOLOGY_SET.has(value);
}

export function isPackageManager(value: string): value is PackageManager {
  return PACKAGE_MANAGER_SET.has(value);
}

export function isScaffoldPreset(value: string): value is ScaffoldPreset {
  return PRESET_SET.has(value);
}

export interface ScaffoldMemberSpec {
  readonly relativePath: string;
  readonly preset: ScaffoldPreset;
  readonly template?: string;
  readonly moduleName?: string;
}

export interface ScaffoldRequest {
  readonly projectName: string;
  readonly parentDir: string;
  readonly topology: ScaffoldTopology;
  readonly preset?: ScaffoldPreset;
  readonly template?: string;
  readonly packageManager: PackageManager;
  readonly moduleName?: string;
  readonly members?: readonly ScaffoldMemberSpec[];
  readonly shouldSkipInstall: boolean;
  readonly shouldInitGit: boolean;
  readonly isDryRun: boolean;
}

export interface PlannedCommand {
  readonly cwd: string;
  readonly binary: string;
  readonly args: readonly string[];
  readonly description: string;
}

export interface InitializedGitRepoSummary {
  readonly repoPath: string;
  readonly mainBranch: string;
  readonly activeBranch: string;
  readonly shortSha: string;
}

export type ScaffoldOutcome =
  | {
      readonly status: "dry-run";
      readonly rootPath: string;
      readonly topology: ScaffoldTopology;
      readonly plannedCommands: readonly PlannedCommand[];
      readonly plannedFiles: readonly string[];
      readonly plannedGitRepos: readonly string[];
    }
  | {
      readonly status: "scaffolded";
      readonly rootPath: string;
      readonly topology: ScaffoldTopology;
      readonly executedCommands: readonly PlannedCommand[];
      readonly createdFiles: readonly string[];
      readonly gitRepos: readonly InitializedGitRepoSummary[];
    };

export interface ProjectScaffolder {
  scaffold(request: ScaffoldRequest): Promise<ScaffoldOutcome>;
}

export type ProjectScaffolderFactory = (workflowConfig: GitWorkflowConfig) => ProjectScaffolder;

function extractPathBasename(targetPath: string): string {
  const normalized = targetPath.replace(/[/\\]+$/, "");
  const slashIndex = Math.max(normalized.lastIndexOf("/"), normalized.lastIndexOf("\\"));
  return slashIndex === -1 ? normalized : normalized.slice(slashIndex + 1);
}

export interface FriendlyStackResolution {
  readonly topology?: ScaffoldTopology;
  readonly preset: ScaffoldPreset;
  readonly template?: string;
}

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

export const FRIENDLY_STACK_NAMES: readonly string[] = [
  "react",
  "vue",
  "nextjs",
  "angular",
  "nestjs",
  "hono",
  "ts",
  "spring-boot",
  "python",
  "go",
  "rust",
  "monorepo",
];

export function resolveFriendlyStackShorthand(rawStack: string): FriendlyStackResolution | null {
  const normalized = rawStack.trim().toLowerCase();
  const mapped = FRIENDLY_STACK_MAP[normalized];
  return mapped ?? null;
}

export function formatScaffoldReceipt(outcome: ScaffoldOutcome): string {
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
              `${extractPathBasename(repo.repoPath)}:${repo.mainBranch}->${repo.activeBranch}@${repo.shortSha}`,
          )
          .join(", ")
      : "none";

  return `ok [${outcome.topology}] ${outcome.rootPath} (commands=${outcome.executedCommands.length}, files=${outcome.createdFiles.length}, git=${gitSummary})`;
}
