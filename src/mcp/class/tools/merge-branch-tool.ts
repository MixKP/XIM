import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorkflowGateway } from "../../../domain/repository/git-workflow-gateway.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const MERGE_BRANCH_INPUT_SCHEMA = {
  branch: z
    .string()
    .min(1)
    .optional()
    .describe("Feature/fix branch to rebase and merge into dev; defaults to current branch."),
  shouldDeleteBranch: z
    .boolean()
    .optional()
    .describe(
      "Delete local feature branch after merging into dev if not checked out in another worktree.",
    ),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Repository or subagent worktree path; defaults to current working directory."),
};

export interface MergeBranchInput {
  readonly branch?: string;
  readonly shouldDeleteBranch?: boolean;
  readonly cwd?: string;
}

export class MergeBranchTool implements McpTool {
  public readonly name = "xim_merge_branch";
  public readonly description =
    "Rebase a feature/fix branch onto dev and fast-forward merge it into dev in one token-minimal call. Worktree-safe for parallel subagents; never merges into main.";

  private readonly gitGateway: GitWorkflowGateway;

  public constructor(gitGateway: GitWorkflowGateway) {
    this.gitGateway = gitGateway;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_merge_branch",
      {
        title: "Rebase and Merge Branch into dev",
        description: this.description,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        inputSchema: MERGE_BRANCH_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: MergeBranchInput = {}): Promise<McpTextResponse> {
    try {
      const outcome = await this.gitGateway.mergeIntoDev({
        repoPath: input.cwd ?? process.cwd(),
        branch: input.branch,
        shouldDeleteBranch: input.shouldDeleteBranch,
      });

      const receipt = gitCommitService.formatMergeReceipt(outcome);
      if (outcome.status === "conflict") {
        return {
          isError: true,
          content: [{ type: "text", text: receipt }],
        };
      }

      return {
        content: [{ type: "text", text: receipt }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_merge_branch", error),
          },
        ],
      };
    }
  }
}
