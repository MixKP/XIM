import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { changeVerificationService } from "../../../domain/class/scan/change-verification-service.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { ChangeVerifier } from "../../../domain/interface/change-verifier.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const VERIFY_CHANGES_INPUT_SCHEMA = {
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Repository path to verify; defaults to current working directory."),
  shouldCheckStagedOnly: z
    .boolean()
    .optional()
    .describe("If true, inspect only staged changes; defaults to false (all changes)."),
};

export interface VerifyChangesInput {
  readonly cwd?: string;
  readonly shouldCheckStagedOnly?: boolean;
}

export class VerifyChangesTool implements McpTool {
  public readonly name = "xim_verify_changes";
  public readonly description =
    "Mechanically scan staged, unstaged, and untracked Git changes for anti-slop violations (banned filenames, secret files, conflict markers, lint/type suppressions, I-prefixed interfaces, unsafe any/assertions, and CLI adapter imports).";

  private readonly verifier: ChangeVerifier;

  public constructor(verifier: ChangeVerifier) {
    this.verifier = verifier;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_verify_changes",
      {
        title: "Verify Git Changes Against Anti-Slop Rules",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: VERIFY_CHANGES_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: VerifyChangesInput = {}): Promise<McpTextResponse> {
    try {
      const outcome = await this.verifier.verify({
        repoPath: input.cwd ?? process.cwd(),
        shouldCheckStagedOnly: input.shouldCheckStagedOnly ?? false,
      });

      const receipt = changeVerificationService.formatVerificationReceipt(outcome);
      if (changeVerificationService.hasErrorSeverityViolations(outcome)) {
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
            text: diagnosticErrorService.formatCaughtError("xim_verify_changes", error),
          },
        ],
      };
    }
  }
}
