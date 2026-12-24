import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { COMMIT_TYPES, type CommitType } from "../../../domain/model/git-commit.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorkflowGateway } from "../../../domain/repository/git-workflow-gateway.js";
import { changeVerificationService } from "../../../domain/class/scan/change-verification-service.js";
import type { ChangeVerifier } from "../../../domain/interface/change-verifier.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const CREATE_COMMIT_INPUT_SCHEMA = {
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
    .max(500)
    .optional()
    .describe("Specific paths to stage; omit to stage all changes."),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Repository path; defaults to current working directory."),
  shouldVerifyChanges: z
    .boolean()
    .optional()
    .describe(
      "If true, run anti-slop change verification before committing and block on error-severity violations.",
    ),
};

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
  readonly shouldVerifyChanges?: boolean;
}

export class CreateCommitTool implements McpTool {
  public readonly name = "xim_create_commit";
  public readonly description =
    "Stage and commit changes with Conventional Commits + Commitizen validation in one token-minimal call. Blocks direct commits to main/dev and can create feat/<name> from dev.";

  private readonly gitGateway: GitWorkflowGateway;
  private readonly changeVerifier?: ChangeVerifier;

  public constructor(gitGateway: GitWorkflowGateway, changeVerifier?: ChangeVerifier) {
    this.gitGateway = gitGateway;
    this.changeVerifier = changeVerifier;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_create_commit",
      {
        title: "Create Conventional Git Commit",
        description: this.description,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        inputSchema: CREATE_COMMIT_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: CreateCommitInput): Promise<McpTextResponse> {
    try {
      const repoPath = input.cwd ?? process.cwd();
      if (input.shouldVerifyChanges === true && this.changeVerifier !== undefined) {
        const verificationOutcome = await this.changeVerifier.verify({
          repoPath,
          shouldCheckStagedOnly: false,
        });
        if (changeVerificationService.hasErrorSeverityViolations(verificationOutcome)) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: changeVerificationService.formatVerificationReceipt(verificationOutcome),
              },
            ],
          };
        }
      }

      const outcome = await this.gitGateway.commit({
        repoPath,
        type: input.type,
        scope: input.scope,
        subject: input.subject,
        body: input.body,
        footer: input.footer,
        isBreaking: input.isBreaking,
        branch: input.branch,
        files: input.files,
      });

      return {
        content: [{ type: "text", text: gitCommitService.formatCommitReceipt(outcome) }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_create_commit", error),
          },
        ],
      };
    }
  }
}
