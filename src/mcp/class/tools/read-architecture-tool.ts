import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { architectureAuditService } from "../../../domain/class/architecture/architecture-audit-service.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { DEFAULT_ARCHITECTURE_FILE } from "../../../domain/model/architecture-diagram.js";
import type { ArchitectureRepository } from "../../../domain/repository/architecture-repository.js";
import { drawioXmlParserService } from "../../../domain/class/architecture/drawio-xml-parser-service.js";
import { drawioXmlRendererService } from "../../../domain/class/architecture/drawio-xml-renderer-service.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const READ_ARCHITECTURE_INPUT_SCHEMA = {
  filePath: z
    .string()
    .min(1)
    .optional()
    .describe("Relative or absolute .drawio file path (default: docs/architecture.drawio)."),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Workspace root directory (defaults to current working directory)."),
  shouldAutoImportIfMissing: z
    .boolean()
    .optional()
    .describe("If true and no .drawio file exists yet, scan the workspace and create one."),
};

export interface ReadArchitectureInput {
  readonly filePath?: string;
  readonly cwd?: string;
  readonly shouldAutoImportIfMissing?: boolean;
}

export class ReadArchitectureTool implements McpTool {
  public readonly name = "xim_read_architecture";
  public readonly description =
    "Read and parse a draw.io architecture diagram (docs/architecture.drawio) into compact Layers, Components, Connections, Clean Architecture boundary warnings, and Mermaid preview—saving ~90% tokens compared to raw XML.";

  private readonly repository: ArchitectureRepository;

  public constructor(repository: ArchitectureRepository) {
    this.repository = repository;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_read_architecture",
      {
        title: "Read Architecture Diagram",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: READ_ARCHITECTURE_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: ReadArchitectureInput = {}): Promise<McpTextResponse> {
    try {
      const workspaceRoot = path.resolve(input.cwd ?? process.cwd());
      const diagramFilePath = path.resolve(
        workspaceRoot,
        input.filePath ?? DEFAULT_ARCHITECTURE_FILE,
      );
      const relativeToRoot = path.relative(workspaceRoot, diagramFilePath);
      if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) {
        throw new Error(
          `Diagram filePath '${diagramFilePath}' must stay within workspace root '${workspaceRoot}'.`,
        );
      }

      let rawXml = await this.repository.readDiagramXml(diagramFilePath);
      if (rawXml === null) {
        if (input.shouldAutoImportIfMissing === true) {
          const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
          rawXml = drawioXmlRendererService.renderDrawioXml(scanned);
          await this.repository.saveDiagramXml(diagramFilePath, rawXml);
        } else {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `Architecture diagram not found at '${diagramFilePath}'. Run 'xim arch' or call 'xim_design_architecture' first.`,
              },
            ],
          };
        }
      }

      const parsed = drawioXmlParserService.parseDrawioXml(rawXml);
      return {
        content: [
          {
            type: "text",
            text: architectureAuditService.formatArchitectureSummary(
              parsed,
              diagramFilePath,
              rawXml,
            ),
          },
        ],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_read_architecture", error),
          },
        ],
      };
    }
  }
}
