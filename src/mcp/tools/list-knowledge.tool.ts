import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KnowledgeCategory, KnowledgeRepository } from "../../domain/knowledge.js";
import type { McpTextResponse, McpTool } from "../mcp-tool.js";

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
      this.name,
      {
        description: this.description,
        inputSchema: {
          query: z
            .string()
            .optional()
            .describe("Optional search phrase matching slug, title, summary, or tags."),
          category: z
            .enum([
              "anti-slop",
              "architecture",
              "design-pattern",
              "naming",
              "principle",
              "workflow",
              "general",
            ])
            .optional()
            .describe("Optional category filter."),
          tag: z.string().optional().describe("Optional exact tag filter."),
          onlyCore: z
            .boolean()
            .optional()
            .describe("If true, return only core foundational playbooks."),
        },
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
