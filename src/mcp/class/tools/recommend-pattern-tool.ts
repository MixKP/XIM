import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KnowledgeRepository } from "../../../domain/repository/knowledge-repository.js";
import { patternRecommendationService } from "../../../domain/class/knowledge/pattern-recommendation-service.js";
import type { RecommendPatternRequest } from "../../../domain/model/pattern-recommendation.js";
import type { ProjectStackDetector } from "../../../domain/interface/project-stack-detector.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const RECOMMEND_PATTERN_INPUT_SCHEMA = {
  taskOrSmell: z
    .string()
    .min(1)
    .describe("Short description of the coding task, architecture challenge, or code smell."),
  cwd: z
    .string()
    .min(1)
    .optional()
    .describe("Optional project root path to auto-detect language and framework stack."),
  language: z
    .string()
    .min(1)
    .optional()
    .describe("Optional language filter (e.g. 'typescript', 'java', 'python', 'go', 'rust')."),
  framework: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Optional framework filter (e.g. 'vue', 'angular', 'react-nextjs', 'spring-boot', 'fastapi').",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(8)
    .optional()
    .describe("Maximum number of recommendations to return (default 4)."),
  includeExcerpts: z
    .boolean()
    .optional()
    .describe(
      "If true, inline targeted playbook excerpts in this response to avoid a second xim_get_knowledge round-trip.",
    ),
};

export type RecommendPatternInput = RecommendPatternRequest;

export class RecommendPatternTool implements McpTool {
  public readonly name = "xim_recommend_pattern";
  public readonly description =
    "Recommend stack-filtered Architecture, GoF Design Patterns, Principles, and Language/Framework idioms with YAGNI stop-rules and exact playbook slugs to fetch.";

  private readonly repository: KnowledgeRepository;
  private readonly stackDetector?: ProjectStackDetector;

  public constructor(repository: KnowledgeRepository, stackDetector?: ProjectStackDetector) {
    this.repository = repository;
    this.stackDetector = stackDetector;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_recommend_pattern",
      {
        title: "Recommend Architecture & Design Patterns",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: RECOMMEND_PATTERN_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: RecommendPatternInput): Promise<McpTextResponse> {
    const reportText = await patternRecommendationService.buildPatternRecommendationReport(
      input,
      this.repository,
      this.stackDetector,
    );
    return {
      content: [{ type: "text", text: reportText }],
    };
  }
}
