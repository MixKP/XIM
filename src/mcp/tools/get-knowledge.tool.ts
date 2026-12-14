import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KnowledgeRepository } from "../../domain/knowledge.js";
import type { McpTextResponse, McpTool } from "../mcp-tool.js";

export interface GetKnowledgeInput {
  readonly slug?: string;
  readonly slugs?: readonly string[];
}

export class GetKnowledgeTool implements McpTool {
  public readonly name = "xim_get_knowledge";
  public readonly description =
    "Fetch full markdown content for one or more xim engineering playbooks by slug.";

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
          slug: z
            .string()
            .min(1)
            .optional()
            .describe("Single playbook slug (for example: 'naming-conventions')."),
          slugs: z
            .array(z.string().min(1))
            .optional()
            .describe("Multiple playbook slugs to fetch in a single call."),
        },
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: GetKnowledgeInput): Promise<McpTextResponse> {
    const requestedSlugs = Array.from(
      new Set([...(input.slug ? [input.slug] : []), ...(input.slugs ?? [])]),
    );

    if (requestedSlugs.length === 0) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: "Provide either 'slug' or 'slugs' to fetch xim playbook content.",
          },
        ],
      };
    }

    const entries = await this.repository.findManyBySlugs(requestedSlugs);
    const foundSlugSet = new Set(entries.map((entry) => entry.slug.toLowerCase()));
    const missingSlugs = requestedSlugs.filter((slug) => !foundSlugSet.has(slug.toLowerCase()));

    if (entries.length === 0) {
      const available = await this.repository.findSummaries();
      const validSlugs = available.map((summary) => summary.slug).join(", ");
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Playbook(s) not found: ${missingSlugs.join(", ")}. Available slugs: ${validSlugs}`,
          },
        ],
      };
    }

    const sections = entries.map(
      (entry) => `<!-- playbook: ${entry.slug} -->\n${entry.rawMarkdown.trim()}`,
    );

    if (missingSlugs.length > 0) {
      sections.push(`Note: Playbook(s) not found: ${missingSlugs.join(", ")}`);
    }

    return {
      content: [{ type: "text", text: sections.join("\n\n---\n\n") }],
    };
  }
}
