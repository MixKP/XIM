import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { codeScanReportService } from "../../../domain/class/code-scan-report-service.js";
import type { WorkspaceCodeScanner } from "../../../domain/interface/workspace-code-scanner.js";
import type { McpTool } from "../../interface/mcp-tool.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";

const SCAN_CODE_INPUT_SCHEMA = {
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Workspace root directory to scan; defaults to current working directory."),
  paths: z
    .array(z.string().min(1))
    .optional()
    .describe("Optional relative file or directory paths within cwd to scope the scan."),
  shouldIncludeTests: z
    .boolean()
    .optional()
    .describe("If true, include test files in the scan; defaults to false."),
  shouldFailOnMedium: z
    .boolean()
    .optional()
    .describe("If true, fail Quality Gate on medium-severity code smells; defaults to false."),
};

export interface ScanCodeInput {
  readonly cwd?: string;
  readonly paths?: readonly string[];
  readonly shouldIncludeTests?: boolean;
  readonly shouldFailOnMedium?: boolean;
}

export class ScanCodeTool implements McpTool {
  public readonly name = "xim_scan_code";
  public readonly description =
    "Run a zero-dependency OWASP Top 10 security, SonarQube-style bug, cognitive complexity, and static code smell scan across a workspace or target paths, returning A-E ratings and a Quality Gate verdict.";

  private readonly scanner: WorkspaceCodeScanner;

  public constructor(scanner: WorkspaceCodeScanner) {
    this.scanner = scanner;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_scan_code",
      {
        title: "Scan Codebase for OWASP Vulnerabilities & Sonar Code Smells",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: SCAN_CODE_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: ScanCodeInput = {}): Promise<McpTextResponse> {
    try {
      const report = await this.scanner.scan({
        rootPath: input.cwd ?? process.cwd(),
        targetPaths: input.paths,
        shouldIncludeTests: input.shouldIncludeTests ?? false,
        shouldFailOnMedium: input.shouldFailOnMedium ?? false,
      });

      const formatted = codeScanReportService.formatReport(report);
      if (report.summary.qualityGate === "FAILED") {
        return {
          isError: true,
          content: [{ type: "text", text: formatted }],
        };
      }

      return {
        content: [{ type: "text", text: formatted }],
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
