import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { KnowledgeRepositoryFactory } from "../../../domain/repository/knowledge-repository.js";
import type { ProjectStackDetector } from "../../../domain/interface/project-stack-detector.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const DOCTOR_INPUT_SCHEMA = {
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Optional workspace path to inspect; defaults to current working directory."),
};

export interface DoctorToolInput {
  readonly cwd?: string;
}

export class DoctorTool implements McpTool {
  public readonly name = "xim_doctor";
  public readonly description =
    "Diagnose xim configuration, loaded playbook count, YAML frontmatter health audit, and detected project language/framework stack.";

  private readonly configLoader: ConfigLoader;
  private readonly createKnowledgeRepository: KnowledgeRepositoryFactory;
  private readonly stackDetector?: ProjectStackDetector;

  public constructor(
    configLoader: ConfigLoader,
    createKnowledgeRepository: KnowledgeRepositoryFactory,
    stackDetector?: ProjectStackDetector,
  ) {
    this.configLoader = configLoader;
    this.createKnowledgeRepository = createKnowledgeRepository;
    this.stackDetector = stackDetector;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_doctor",
      {
        title: "Diagnose Workspace & Playbook Health",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: DOCTOR_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: DoctorToolInput = {}): Promise<McpTextResponse> {
    try {
      const workspaceRoot = input.cwd ?? process.cwd();
      const { config, configSourcePath } = await this.configLoader.load(undefined, workspaceRoot);
      const repository = this.createKnowledgeRepository(config);
      const summaries = await repository.findSummaries();
      const auditIssues = await repository.auditHealth();
      const errorIssues = auditIssues.filter((issue) => issue.severity === "error");
      const mcpEntry = this.configLoader.resolveMcpServerEntry(config);

      const lines = [
        `xim doctor (${config.serverName})`,
        `- Config source: ${configSourcePath ?? "built-in defaults"}`,
        `- MCP command: ${mcpEntry.command} ${mcpEntry.args.join(" ")}`,
        `- Knowledge dirs: ${config.knowledgeDirs.join(", ")}`,
        `- Playbooks: ${summaries.length} loaded`,
        `- Health audit: ${errorIssues.length === 0 ? "OK (0 issues)" : `FAILED (${errorIssues.length} error(s))`}`,
      ];

      if (this.stackDetector !== undefined) {
        const detected = await this.stackDetector.detect(workspaceRoot);
        const languagesText =
          detected.languageSlugs.length > 0 ? detected.languageSlugs.join(", ") : "none";
        const frameworksText =
          detected.frameworkSlugs.length > 0 ? detected.frameworkSlugs.join(", ") : "none";
        lines.push(`- Active stack: languages=[${languagesText}] frameworks=[${frameworksText}]`);
      }

      for (const issue of auditIssues) {
        lines.push(`- [${issue.severity}] ${issue.slug}: ${issue.message}`);
      }

      return {
        isError: errorIssues.length > 0 ? true : undefined,
        content: [{ type: "text", text: lines.join("\n") }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_doctor", error),
          },
        ],
      };
    }
  }
}
