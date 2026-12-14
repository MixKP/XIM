import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COMMIT_TYPES, type CommitType, type GitCommitGateway } from "../../domain/git-commit.js";
import type { McpTextResponse, McpTool } from "../mcp-tool.js";

export interface CreateCommitInput {
  readonly type: CommitType;
  readonly scope?: string;
  readonly subject: string;
  readonly body?: string;
  readonly footer?: string;
  readonly isBreaking?: boolean;
  readonly branch?: string;
  readonly files?: readonly string[];
  readonly cwd?: string;
}

export class CreateCommitTool implements McpTool {
  public readonly name = "xim_create_commit";
  public readonly description =
    "Stage and commit changes with Conventional Commits + Commitizen validation in one token-minimal call. Blocks direct commits to main/dev and can create feat/<name> from dev.";

  private readonly gitGateway: GitCommitGateway;

  public constructor(gitGateway: GitCommitGateway) {
    this.gitGateway = gitGateway;
  }

  public register(server: McpServer): void {
    server.registerTool(
      this.name,
      {
        description: this.description,
        inputSchema: {
          type: z.enum(COMMIT_TYPES).describe("Conventional Commit type."),
          scope: z.string().min(1).optional().describe("Optional commit scope."),
          subject: z.string().min(1).describe("Short imperative lowercase summary, no period."),
          body: z.string().optional().describe("Optional commit body."),
          footer: z.string().optional().describe("Optional commit footer or issue reference."),
          isBreaking: z.boolean().optional().describe("True if this is a breaking change."),
          branch: z
            .string()
            .min(1)
            .optional()
            .describe("Target branch (e.g. 'feat/auth'). Created from dev if missing."),
          files: z
            .array(z.string().min(1))
            .optional()
            .describe("Specific paths to stage; omit to stage all changes."),
          cwd: z
            .string()
            .min(1)
            .optional()
            .describe("Repository path; defaults to current working directory."),
        },
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: CreateCommitInput): Promise<McpTextResponse> {
    try {
      const outcome = await this.gitGateway.commit({
        repoPath: input.cwd ?? process.cwd(),
        type: input.type,
        scope: input.scope,
        subject: input.subject,
        body: input.body,
        footer: input.footer,
        isBreaking: input.isBreaking,
        branch: input.branch,
        files: input.files,
      });

      if (outcome.status === "noop") {
        return {
          content: [{ type: "text", text: `noop [${outcome.branch}] nothing to commit` }],
        };
      }

      const fileLabel = outcome.stagedFileCount === 1 ? "file" : "files";
      return {
        content: [
          {
            type: "text",
            text: `ok ${outcome.shortSha} [${outcome.branch}] ${outcome.header} (${outcome.stagedFileCount} ${fileLabel})`,
          },
        ],
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `error: ${message}` }],
      };
    }
  }
}
