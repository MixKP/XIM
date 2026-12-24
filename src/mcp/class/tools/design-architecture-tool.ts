import path from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { architectureAuditService } from "../../../domain/class/architecture/architecture-audit-service.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import {
  ARCHITECTURE_NODE_KINDS,
  DEFAULT_ARCHITECTURE_FILE,
  type ArchitectureEdgeSpec,
  type ArchitectureLayerSpec,
  type ArchitectureNodeSpec,
} from "../../../domain/model/architecture-diagram.js";
import {
  UML_CLASS_STEREOTYPES,
  UML_RELATION_KINDS,
  UML_SEQUENCE_MESSAGE_KINDS,
  UML_SEQUENCE_PARTICIPANT_KINDS,
  UML_STATE_NODE_KINDS,
  UML_USE_CASE_LINK_KINDS,
  type UmlDiagramPageSpec,
} from "../../../domain/model/uml-diagram.js";
import type { ArchitectureRepository } from "../../../domain/repository/architecture-repository.js";
import type { ArchitectureStudioLauncher } from "../../../domain/interface/architecture-studio-launcher.js";
import { drawioXmlRendererService } from "../../../domain/class/architecture/drawio-xml-renderer-service.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

export interface DesignArchitectureInput {
  readonly title: string;
  readonly layers?: readonly ArchitectureLayerSpec[];
  readonly nodes?: readonly ArchitectureNodeSpec[];
  readonly edges?: readonly ArchitectureEdgeSpec[];
  readonly umlPages?: readonly UmlDiagramPageSpec[];
  readonly filePath?: string;
  readonly cwd?: string;
  readonly shouldOpenStudio?: boolean;
}

const nodeKindSchema = z.enum(ARCHITECTURE_NODE_KINDS);

const layerSchema = z.object({
  id: z
    .string()
    .min(1)
    .describe(
      "Unique layer id (e.g. 'gateway', 'services', 'domain', 'queue', 'database', 'infra').",
    ),
  label: z.string().min(1).describe("Human-readable swimlane title."),
  kind: nodeKindSchema
    .optional()
    .describe(
      "Semantic layer kind ('frontend', 'gateway', 'api', 'domain', 'queue', 'cache', 'database', 'adapter', 'infra', 'external', 'module').",
    ),
});

const nodeSchema = z.object({
  id: z.string().min(1).describe("Unique component id referenced by edges."),
  label: z.string().min(1).describe("Short readable component name."),
  layerId: z.string().min(1).optional().describe("Optional parent layer id."),
  kind: nodeKindSchema.optional().describe("Semantic node kind."),
  tech: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Technology SVG logo slug (e.g. 'docker', 'kubernetes', 'go', 'rust', 'python', 'java', 'typescript', 'nodejs', 'react', 'nextjs', 'vue', 'angular', 'nestjs', 'spring-boot', 'fastapi', 'hono', 'postgresql', 'mysql', 'mongodb', 'redis', 'kafka', 'rabbitmq', 'nginx', 'gateway', 'graphql', 'grpc', 's3', 'auth').",
    ),
  subtitle: z.string().min(1).optional().describe("Optional tech/protocol/role subtitle."),
});

const edgeSchema = z.object({
  from: z.string().min(1).describe("Source node id."),
  to: z.string().min(1).describe("Target node id."),
  label: z
    .string()
    .min(1)
    .optional()
    .describe("Optional relationship label (e.g. 'calls', 'implements')."),
});

const umlClassPageSchema = z.object({
  diagramKind: z.literal("uml-class"),
  id: z.string().min(1),
  title: z.string().min(1),
  classes: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        stereotype: z.enum(UML_CLASS_STEREOTYPES).optional(),
        attributes: z.array(z.string().min(1)).max(32).optional(),
        methods: z.array(z.string().min(1)).max(32).optional(),
      }),
    )
    .min(1)
    .max(100),
  relations: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        kind: z.enum(UML_RELATION_KINDS),
        label: z.string().min(1).optional(),
        multiplicity: z.string().min(1).optional(),
      }),
    )
    .max(250)
    .optional(),
});

const umlSequencePageSchema = z.object({
  diagramKind: z.literal("uml-sequence"),
  id: z.string().min(1),
  title: z.string().min(1),
  participants: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum(UML_SEQUENCE_PARTICIPANT_KINDS).optional(),
      }),
    )
    .min(1)
    .max(32),
  messages: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum(UML_SEQUENCE_MESSAGE_KINDS).optional(),
      }),
    )
    .max(120),
});

const umlUseCasePageSchema = z.object({
  diagramKind: z.literal("uml-use-case"),
  id: z.string().min(1),
  title: z.string().min(1),
  systemName: z.string().min(1),
  actors: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        side: z.enum(["left", "right"]).optional(),
      }),
    )
    .min(1)
    .max(24),
  useCases: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
      }),
    )
    .min(1)
    .max(64),
  links: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        kind: z.enum(UML_USE_CASE_LINK_KINDS).optional(),
        label: z.string().min(1).optional(),
      }),
    )
    .max(150)
    .optional(),
});

const umlStatePageSchema = z.object({
  diagramKind: z.literal("uml-state"),
  id: z.string().min(1),
  title: z.string().min(1),
  states: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        kind: z.enum(UML_STATE_NODE_KINDS).optional(),
        description: z.string().min(1).optional(),
      }),
    )
    .min(1)
    .max(64),
  transitions: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        label: z.string().min(1).optional(),
      }),
    )
    .max(150),
});

const umlPageSchema = z.discriminatedUnion("diagramKind", [
  umlClassPageSchema,
  umlSequencePageSchema,
  umlUseCasePageSchema,
  umlStatePageSchema,
]);

const DESIGN_ARCHITECTURE_INPUT_SCHEMA = {
  title: z.string().min(1).describe("Architecture diagram title."),
  layers: z.array(layerSchema).max(32).optional().describe("Horizontal swimlane layers."),
  nodes: z
    .array(nodeSchema)
    .max(250)
    .optional()
    .describe("Architecture components/modules (optional when umlPages are provided)."),
  edges: z
    .array(edgeSchema)
    .max(500)
    .optional()
    .describe("Directed connections between components."),
  umlPages: z
    .array(umlPageSchema)
    .max(16)
    .optional()
    .describe(
      "Additional draw.io tabs for UML diagrams ('uml-class', 'uml-sequence', 'uml-use-case', 'uml-state').",
    ),
  filePath: z
    .string()
    .min(1)
    .optional()
    .describe("Relative or absolute output .drawio path (default: docs/architecture.drawio)."),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Workspace root directory (defaults to current working directory)."),
  shouldOpenStudio: z
    .boolean()
    .optional()
    .describe(
      "If true, launch the local draw.io popup studio in the user's browser for live review and editing.",
    ),
};

const APPROVAL_GATE_NOTE = [
  "",
  "## Human Approval Gate",
  "- Present this architecture diagram to the user and confirm it matches their intent before writing production code.",
  "- The user can run `xim arch` (or edit the opened draw.io popup) to adjust boxes/arrows live, then notify you to call `xim_read_architecture`.",
].join("\n");

export class DesignArchitectureTool implements McpTool {
  public readonly name = "xim_design_architecture";
  public readonly description =
    "Deterministically generate a clean, auto-laid-out draw.io architecture diagram (docs/architecture.drawio) from structured layers, nodes, and edges—never hand-write raw XML. Optionally pops open the interactive draw.io web studio so the human can review and edit before coding.";

  private readonly repository: ArchitectureRepository;
  private readonly studioLauncher?: ArchitectureStudioLauncher;

  public constructor(
    repository: ArchitectureRepository,
    studioLauncher?: ArchitectureStudioLauncher,
  ) {
    this.repository = repository;
    this.studioLauncher = studioLauncher;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_design_architecture",
      {
        title: "Design Architecture Diagram",
        description: this.description,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: DESIGN_ARCHITECTURE_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: DesignArchitectureInput): Promise<McpTextResponse> {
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

      const spec = {
        title: input.title,
        layers: input.layers ?? [],
        nodes: input.nodes ?? [],
        edges: input.edges ?? [],
        umlPages: input.umlPages,
      };
      const xml = drawioXmlRendererService.renderDrawioXml(spec);
      await this.repository.saveDiagramXml(diagramFilePath, xml);

      let studioLine = "";
      if (input.shouldOpenStudio === true && this.studioLauncher !== undefined) {
        const session = await this.studioLauncher.launchStudio({
          diagramFilePath,
          workspaceRoot,
          shouldOpenBrowser: true,
          shouldWaitUntilClosed: false,
        });
        studioLine = `\nStudio URL: ${session.studioUrl} (auto-synced to ${diagramFilePath})`;
      }

      const summary = architectureAuditService.formatArchitectureSummary(spec, diagramFilePath);

      return {
        content: [{ type: "text", text: `${summary}${studioLine}\n${APPROVAL_GATE_NOTE}` }],
      };
    } catch (error: unknown) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: diagnosticErrorService.formatCaughtError("xim_design_architecture", error),
          },
        ],
      };
    }
  }
}
