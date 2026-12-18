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

export interface StackChoiceDefinition {
  readonly id: string;
  readonly label: string;
  readonly preset: ScaffoldPreset;
  readonly template?: string;
}

export const FRONTEND_STACK_CHOICES = [
  {
    id: "react",
    label: "React (Vite + TypeScript)",
    preset: "vite",
    template: "react-ts",
  },
  {
    id: "vue",
    label: "Vue 3 (Vite + TypeScript)",
    preset: "vite",
    template: "vue-ts",
  },
  {
    id: "nextjs",
    label: "Next.js (App Router + TypeScript)",
    preset: "nextjs",
  },
  {
    id: "angular",
    label: "Angular (Strict Standalone)",
    preset: "angular",
  },
  {
    id: "svelte",
    label: "Svelte (Vite + TypeScript)",
    preset: "vite",
    template: "svelte-ts",
  },
] as const satisfies readonly StackChoiceDefinition[];

export type FrontendStackId = (typeof FRONTEND_STACK_CHOICES)[number]["id"];

export const BACKEND_STACK_CHOICES = [
  {
    id: "nestjs",
    label: "NestJS (TypeScript)",
    preset: "nestjs",
  },
  {
    id: "hono",
    label: "Hono (TypeScript Node.js API)",
    preset: "hono",
    template: "nodejs",
  },
  {
    id: "spring-boot",
    label: "Spring Boot (Java 21)",
    preset: "spring-boot",
  },
  {
    id: "python",
    label: "Python (uv / FastAPI-ready)",
    preset: "python-uv",
  },
  {
    id: "go",
    label: "Go (go mod service)",
    preset: "go-mod",
  },
  {
    id: "rust",
    label: "Rust (Cargo service)",
    preset: "rust-cargo",
  },
  {
    id: "ts",
    label: "Clean TypeScript service (ts-clean)",
    preset: "ts-clean",
  },
] as const satisfies readonly StackChoiceDefinition[];

export type BackendStackId = (typeof BACKEND_STACK_CHOICES)[number]["id"];

export type FullStackLayout = "monorepo" | "multi-repo";

export interface FullStackScaffoldPlan {
  readonly topology: FullStackLayout;
  readonly preset?: ScaffoldPreset;
  readonly members: readonly ScaffoldMemberSpec[];
}

export interface FriendlyStackResolution {
  readonly topology?: ScaffoldTopology;
  readonly preset: ScaffoldPreset;
  readonly template?: string;
}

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
