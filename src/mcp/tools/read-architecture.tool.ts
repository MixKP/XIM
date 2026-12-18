import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  DEFAULT_ARCHITECTURE_FILE,
  formatArchitectureSummary,
  parseDrawioXml,
  renderDrawioXml,
  type ArchitectureRepository,
} from "../../domain/architecture-diagram.js";
import { READ_ONLY_TOOL_ANNOTATIONS, type McpTextResponse, type McpTool } from "../mcp-tool.js";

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
      this.name,
      {
        description: this.description,
        annotations: READ_ONLY_TOOL_ANNOTATIONS,
        inputSchema: {
          filePath: z
            .string()
            .min(1)
            .optional()
            .describe(
              "Relative or absolute .drawio file path (default: docs/architecture.drawio).",
            ),
          cwd: z
            .string()
            .min(1)
            .optional()
            .describe("Workspace root directory (defaults to current working directory)."),
          shouldAutoImportIfMissing: z
            .boolean()
            .optional()
            .describe("If true and no .drawio file exists yet, scan the workspace and create one."),
        },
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

      let rawXml = await this.repository.readDiagramXml(diagramFilePath);
      if (rawXml === null) {
        if (input.shouldAutoImportIfMissing === true) {
          const scanned = await this.repository.scanWorkspaceArchitecture(workspaceRoot);
          rawXml = renderDrawioXml(scanned);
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

      const parsed = parseDrawioXml(rawXml);
      return {
        content: [{ type: "text", text: formatArchitectureSummary(parsed, diagramFilePath) }],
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
