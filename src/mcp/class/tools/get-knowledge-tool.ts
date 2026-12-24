import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { knowledgeService } from "../../../domain/class/knowledge/knowledge-service.js";
import type { KnowledgeEntry } from "../../../domain/model/knowledge.js";
import type { KnowledgeRepository } from "../../../domain/repository/knowledge-repository.js";
import { markdownSectionService } from "../../../domain/class/knowledge/markdown-section-service.js";
import type { McpTextResponse } from "../../model/mcp-tool-response.js";
import type { McpTool } from "../../interface/mcp-tool.js";

const isRequestedSlugFound = (
  rawSlug: string,
  entries: readonly KnowledgeEntry[],
  foundSlugSet: ReadonlySet<string>,
): boolean => {
  const lower = rawSlug.trim().toLowerCase();
  if (
    foundSlugSet.has(lower) ||
    foundSlugSet.has(knowledgeService.resolvePlaybookSlugAlias(lower))
  ) {
    return true;
  }
  const groupSlugs = knowledgeService.resolvePlaybookGroupSlugs(lower);
  if (groupSlugs !== null) {
    return groupSlugs.some((slug) => foundSlugSet.has(slug));
  }
  const owaspGroup = knowledgeService.resolveOwaspGroupFilter(lower);
  if (owaspGroup === null) {
    return false;
  }
  return entries.some((entry) => {
    const coords = knowledgeService.parseOwaspPlaybookSlug(entry.slug);
    if (entry.category !== "owasp" && coords === null) {
      return false;
    }
    return owaspGroup.year === undefined || coords?.year === owaspGroup.year;
  });
};

const renderFilteredEntrySections = (
  entries: readonly KnowledgeEntry[],
  sectionFilters: readonly string[],
): string[] => {
  const extractedEntries = entries.map((entry) => ({
    entry,
    extracted: markdownSectionService.extractMarkdownSections(entry.content, sectionFilters),
  }));
  const matchedEntries = extractedEntries.filter(
    (item) => item.extracted.matchedMarkdown.length > 0,
  );
  if (entries.length > 1 && matchedEntries.length > 0) {
    return matchedEntries.map(
      ({ entry, extracted }) =>
        `<!-- playbook: ${entry.slug} (${entry.category}) [sections: ${extracted.matchedHeadings.join(", ")}] -->\n${extracted.matchedMarkdown}`,
    );
  }
  return extractedEntries.map(({ entry, extracted }) => {
    if (extracted.matchedMarkdown.length > 0) {
      return `<!-- playbook: ${entry.slug} (${entry.category}) [sections: ${extracted.matchedHeadings.join(", ")}] -->\n${extracted.matchedMarkdown}`;
    }
    const headingsHint =
      extracted.availableHeadings.length > 0
        ? ` Available sections: ${extracted.availableHeadings.join(", ")}.`
        : "";
    return `<!-- playbook: ${entry.slug} (${entry.category}) -->\nNo sections matched [${sectionFilters.join(", ")}].${headingsHint}`;
  });
};

const GET_KNOWLEDGE_INPUT_SCHEMA = {
  slug: z
    .string()
    .min(1)
    .optional()
    .describe("Single playbook slug (for example: 'naming-conventions')."),
  slugs: z
    .array(z.string().min(1))
    .max(64)
    .optional()
    .describe("Multiple playbook slugs to fetch in a single call."),
  sections: z
    .array(z.string().min(1))
    .max(32)
    .optional()
    .describe(
      "Optional markdown heading or pattern keywords to extract only matching sections and save tokens.",
    ),
  includeFrontmatter: z
    .boolean()
    .optional()
    .describe("If true, include raw YAML frontmatter; defaults to false to save tokens."),
};

export interface GetKnowledgeInput {
  readonly slug?: string;
  readonly slugs?: readonly string[];
  readonly sections?: readonly string[];
  readonly includeFrontmatter?: boolean;
}

export class GetKnowledgeTool implements McpTool {
  public readonly name = "xim_get_knowledge";
  public readonly description =
    "Fetch playbook markdown content for one or more slugs in one batch (strips YAML frontmatter by default to save tokens).";

  private readonly repository: KnowledgeRepository;

  public constructor(repository: KnowledgeRepository) {
    this.repository = repository;
  }

  public register(server: McpServer): void {
    server.registerTool(
      "xim_get_knowledge",
      {
        title: "Read Engineering Playbooks",
        description: this.description,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
        inputSchema: GET_KNOWLEDGE_INPUT_SCHEMA,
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
    const missingSlugs = requestedSlugs.filter(
      (slug) => !isRequestedSlugFound(slug, entries, foundSlugSet),
    );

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

    const shouldIncludeFrontmatter = input.includeFrontmatter === true;
    const sectionFilters = (input.sections ?? [])
      .map((section) => section.trim())
      .filter((section) => section.length > 0);
    const hasSectionFilters = sectionFilters.length > 0;

    const sections =
      hasSectionFilters && !shouldIncludeFrontmatter
        ? renderFilteredEntrySections(entries, sectionFilters)
        : entries.map((entry) => {
            const bodyText = shouldIncludeFrontmatter
              ? entry.rawMarkdown.trim()
              : entry.content.trim();
            return `<!-- playbook: ${entry.slug} (${entry.category}) -->\n${bodyText}`;
          });

    if (missingSlugs.length > 0) {
      sections.push(`Note: Playbook(s) not found: ${missingSlugs.join(", ")}`);
    }

    return {
      content: [{ type: "text", text: sections.join("\n\n---\n\n") }],
    };
  }
}
