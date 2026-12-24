import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorktreeGateway } from "../../../domain/repository/git-workflow-gateway.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const PREPARE_WORKTREE_INPUT_SCHEMA = {
  branch: z
    .string()
    .min(1)
    .describe("Feature/fix branch name (e.g. 'feat/auth-slice') branched from dev."),
  worktreePath: z
    .string()
    .min(1)
    .optional()
    .describe("Optional destination directory for the worktree; defaults to a sibling directory."),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Repository path; defaults to current working directory."),
};

export interface PrepareWorktreeInput {
  readonly branch: string;
  readonly worktreePath?: string;
  readonly cwd?: string;
}

export class PrepareWorktreeTool implements McpTool {
  public readonly name = "xim_prepare_worktree";
  public readonly description =
    "Create or reuse an isolated Git worktree branched from dev for parallel sub-agent work in one token-minimal call. Enforces valid <prefix>/<kebab-name> branches and blocks protected main/dev.";

  private readonly gitGateway: GitWorktreeGateway;

  public constructor(gitGateway: GitWorktreeGateway) {
    this.gitGateway = gitGateway;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_prepare_worktree",
      {
        title: "Prepare Isolated Git Worktree",
        description: this.description,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: PREPARE_WORKTREE_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: PrepareWorktreeInput): Promise<McpTextResponse> {
    try {
      const outcome = await this.gitGateway.prepareWorktree({
        repoPath: input.cwd ?? process.cwd(),
        branch: input.branch,
        worktreePath: input.worktreePath,
      });

      return {
        content: [{ type: "text", text: gitCommitService.formatWorktreeReceipt(outcome) }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_prepare_worktree", error),
          },
        ],
      };
    }
  }
}
