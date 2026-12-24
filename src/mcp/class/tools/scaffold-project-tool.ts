import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { projectScaffoldService } from "../../../domain/class/workspace/project-scaffold-service.js";
import type { ProjectScaffolder } from "../../../domain/interface/project-scaffolder.js";
import {
  PACKAGE_MANAGERS,
  SCAFFOLD_PRESETS,
  SCAFFOLD_TOPOLOGIES,
  type FullStackLayout,
  type PackageManager,
  type ScaffoldMemberSpec,
  type ScaffoldPreset,
  type ScaffoldTopology,
} from "../../../domain/model/project-scaffold.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

export interface ScaffoldProjectInput {
  readonly projectName: string;
  readonly parentDir?: string;
  readonly topology?: ScaffoldTopology;
  readonly preset?: ScaffoldPreset;
  readonly template?: string;
  readonly frontend?: string;
  readonly backend?: string;
  readonly packageManager?: PackageManager;
  readonly moduleName?: string;
  readonly members?: readonly ScaffoldMemberSpec[];
  readonly shouldSkipInstall?: boolean;
  readonly shouldInitGit?: boolean;
  readonly isDryRun?: boolean;
}

const memberSpecSchema = z.object({
  relativePath: z.string().min(1).describe("Relative path inside workspace (e.g. 'apps/web')."),
  preset: z.enum(SCAFFOLD_PRESETS).describe("Official ecosystem CLI or clean scaffold preset."),
  template: z.string().min(1).optional().describe("Optional preset template (e.g. 'vue-ts')."),
  moduleName: z.string().min(1).optional().describe("Optional module name (e.g. Go module path)."),
});

const SCAFFOLD_PROJECT_INPUT_SCHEMA = {
  projectName: z
    .string()
    .min(1)
    .describe("Lowercase kebab-case project or workspace directory name."),
  parentDir: z
    .string()
    .min(1)
    .optional()
    .describe("Parent directory where the project is created; defaults to cwd."),
  topology: z
    .enum(SCAFFOLD_TOPOLOGIES)
    .optional()
    .describe(
      "Repository topology: single-repo (default), monorepo, monorepo-member, or multi-repo.",
    ),
  preset: z
    .enum(SCAFFOLD_PRESETS)
    .optional()
    .describe(
      "Official scaffolder preset (required for single-repo/monorepo-member; defaults to pnpm-monorepo for monorepo).",
    ),
  template: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Optional template for vite (e.g. 'vue-ts', 'react-ts'), hono ('nodejs'), or spring-boot dependencies.",
    ),
  frontend: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Optional friendly frontend framework (react, vue, nextjs, angular, svelte). Pair with 'backend' for full-stack.",
    ),
  backend: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Optional friendly backend framework (nestjs, hono, spring-boot, python, go, rust, ts). Pair with 'frontend' for full-stack.",
    ),
  packageManager: z
    .enum(PACKAGE_MANAGERS)
    .optional()
    .describe("JS/TS package manager: npm (default), pnpm, yarn, or bun."),
  moduleName: z
    .string()
    .min(1)
    .optional()
    .describe("Optional module path (e.g. 'github.com/acme/api' for go-mod)."),
  members: z
    .array(memberSpecSchema)
    .max(64)
    .optional()
    .describe("Sub-apps/packages for monorepo or independent repositories for multi-repo."),
  shouldSkipInstall: z
    .boolean()
    .optional()
    .describe("Skip dependency installation during scaffold (defaults to true for speed)."),
  shouldInitGit: z
    .boolean()
    .optional()
    .describe(
      "Initialize Day-0 Git main -> dev topology (defaults to true; ignored for monorepo-member).",
    ),
  isDryRun: z
    .boolean()
    .optional()
    .describe("Preview exact non-interactive commands and git roots without writing disk."),
};

export class ScaffoldProjectTool implements McpTool {
  public readonly name = "xim_scaffold_project";
  public readonly description =
    "Bootstrap a new single-repo, monorepo, monorepo-member, or multi-repo project using official non-interactive ecosystem CLIs (vite, nextjs, angular, nestjs, hono, turborepo, pnpm-monorepo, ts-clean, spring-boot, python-uv, go-mod, rust-cargo) and initialize main -> dev Git topology without wasting LLM tokens writing boilerplate.";

  private readonly scaffolder: ProjectScaffolder;

  public constructor(scaffolder: ProjectScaffolder) {
    this.scaffolder = scaffolder;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_scaffold_project",
      {
        title: "Scaffold New Project or Workspace",
        description: this.description,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: true,
        },
        inputSchema: SCAFFOLD_PROJECT_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: ScaffoldProjectInput): Promise<McpTextResponse> {
    try {
      let topology: ScaffoldTopology = input.topology ?? "single-repo";
      let preset: ScaffoldPreset | undefined = input.preset;
      let template: string | undefined = input.template;
      let members: readonly ScaffoldMemberSpec[] | undefined = input.members;

      if (input.frontend !== undefined && input.backend !== undefined) {
        const layout: FullStackLayout = topology === "multi-repo" ? "multi-repo" : "monorepo";
        const plan = projectScaffoldService.buildFullStackScaffoldPlan(
          input.frontend,
          input.backend,
          layout,
        );
        topology = plan.topology;
        preset = plan.preset;
        members = plan.members;
      } else if (input.frontend !== undefined) {
        const feChoice = projectScaffoldService.resolveFrontendChoice(input.frontend);
        if (feChoice === null) {
          throw new Error(`Unknown frontend framework '${input.frontend}'.`);
        }
        preset = feChoice.preset;
        template = template ?? feChoice.template;
      } else if (input.backend !== undefined) {
        const beChoice = projectScaffoldService.resolveBackendChoice(input.backend);
        if (beChoice === null) {
          throw new Error(`Unknown backend framework '${input.backend}'.`);
        }
        preset = beChoice.preset;
        template = template ?? beChoice.template;
      }

      const outcome = await this.scaffolder.scaffold({
        projectName: input.projectName,
        parentDir: input.parentDir ?? process.cwd(),
        topology,
        preset,
        template,
        packageManager: input.packageManager ?? "npm",
        moduleName: input.moduleName,
        members,
        shouldSkipInstall: input.shouldSkipInstall ?? true,
        shouldInitGit: input.shouldInitGit ?? true,
        isDryRun: input.isDryRun ?? false,
      });

      return {
        content: [{ type: "text", text: projectScaffoldService.formatScaffoldReceipt(outcome) }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_scaffold_project", error),
          },
        ],
      };
    }
  }
}
