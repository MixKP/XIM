import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { KNOWLEDGE_CATEGORIES, type KnowledgeCategory } from "../../../domain/model/knowledge.js";
import type { KnowledgeRepository } from "../../../domain/repository/knowledge-repository.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const LIST_KNOWLEDGE_INPUT_SCHEMA = {
  query: z
    .string()
    .optional()
    .describe("Optional search phrase matching slug, title, summary, or tags."),
  category: z.enum(KNOWLEDGE_CATEGORIES).optional().describe("Optional category filter."),
  tag: z.string().optional().describe("Optional exact tag filter."),
  onlyCore: z.boolean().optional().describe("If true, return only core foundational playbooks."),
};

export interface ListKnowledgeInput {
  readonly query?: string;
  readonly category?: KnowledgeCategory;
  readonly tag?: string;
  readonly onlyCore?: boolean;
}

export class ListKnowledgeTool implements McpTool {
  public readonly name = "xim_list_knowledge";
  public readonly description =
    "List or filter available xim software engineering playbooks (Clean Code, Naming Conventions, Design Patterns, Anti-Slop guardrails).";

  private readonly repository: KnowledgeRepository;

  public constructor(repository: KnowledgeRepository) {
    this.repository = repository;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_list_knowledge",
      {
        title: "List Engineering Playbooks",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: LIST_KNOWLEDGE_INPUT_SCHEMA,
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: ListKnowledgeInput): Promise<McpTextResponse> {
    const summaries = await this.repository.findSummaries({
      query: input.query,
      category: input.category,
      tag: input.tag,
      onlyCore: input.onlyCore,
    });

    if (summaries.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No matching xim playbooks found. Try calling xim_list_knowledge without filters.",
          },
        ],
      };
    }

    const lines = [
      `Found ${summaries.length} xim playbook(s):`,
      "",
      ...summaries.map((summary) => {
        const coreBadge = summary.isCore ? "[core]" : "[guide]";
        const tags = summary.tags.length > 0 ? ` | tags: ${summary.tags.join(", ")}` : "";
        return `- **${summary.slug}** ${coreBadge} (${summary.category}${tags}): ${summary.summary}`;
      }),
      "",
      "Call `xim_get_knowledge` with `slug` or `slugs` to read the full playbook(s).",
    ];

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  }
}
