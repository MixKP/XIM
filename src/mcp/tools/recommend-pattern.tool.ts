import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KnowledgeRepository } from "../../domain/knowledge.js";
import { extractMarkdownSections } from "../../domain/markdown-section.js";
import {
  normalizeFrameworkSlug,
  normalizeLanguageSlug,
  type ProjectStackDetector,
} from "../../domain/project-stack.js";
import { READ_ONLY_TOOL_ANNOTATIONS, type McpTextResponse, type McpTool } from "../mcp-tool.js";

const COMPACT_PLAYBOOK_MAX_LINES = 45;

export interface RecommendPatternInput {
  readonly taskOrSmell: string;
  readonly cwd?: string;
  readonly language?: string;
  readonly framework?: string;
  readonly limit?: number;
  readonly includeExcerpts?: boolean;
}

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
      this.name,
      {
        description: this.description,
        annotations: READ_ONLY_TOOL_ANNOTATIONS,
        inputSchema: {
          taskOrSmell: z
            .string()
            .min(1)
            .describe(
              "Short description of the coding task, architecture challenge, or code smell.",
            ),
          cwd: z
            .string()
            .min(1)
            .optional()
            .describe("Optional project root path to auto-detect language and framework stack."),
          language: z
            .string()
            .min(1)
            .optional()
            .describe(
              "Optional language filter (e.g. 'typescript', 'java', 'python', 'go', 'rust').",
            ),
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
        },
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: RecommendPatternInput): Promise<McpTextResponse> {
    const { languageSlugs, frameworkSlugs } = await this.resolveActiveStack(input);
    const maxResults = input.limit ?? 4;

    const recommendations = await this.repository.recommendPatterns({
      problemDescription: input.taskOrSmell,
      languageSlugs,
      frameworkSlugs,
    });
    const topMatches = recommendations.slice(0, maxResults);

    const lines = [`# Pattern Recommendations for: "${input.taskOrSmell}"`];
    if (languageSlugs.length > 0 || frameworkSlugs.length > 0) {
      const stackParts: string[] = [];
      if (languageSlugs.length > 0) {
        stackParts.push(`languages=[${languageSlugs.join(", ")}]`);
      }
      if (frameworkSlugs.length > 0) {
        stackParts.push(`frameworks=[${frameworkSlugs.join(", ")}]`);
      }
      lines.push(`Detected stack: ${stackParts.join(" ")}`);
    }
    lines.push("");

    if (topMatches.length === 0) {
      lines.push(
        "No specialized pattern matched — prefer plain self-documenting functions and strict types (YAGNI).",
      );
      lines.push("");
    } else {
      for (const recommendation of topMatches) {
        const classificationBadge = recommendation.classification
          ? ` [${recommendation.classification}]`
          : "";
        const signalsText =
          recommendation.matchedSignals.length > 0
            ? ` (matched: ${recommendation.matchedSignals.join(", ")})`
            : "";
        lines.push(`## ${recommendation.patternName}${classificationBadge}${signalsText}`);
        lines.push(`- **When to use:** ${recommendation.whenToUse}`);
        lines.push(`- **YAGNI Stop-Rule:** ${recommendation.stopRule}`);
        lines.push(`- **Source playbook:** \`${recommendation.sourceSlug}\``);
        lines.push("");
      }
    }

    const recommendedSlugs = Array.from(
      new Set([
        "anti-slop-guardrails",
        ...languageSlugs,
        ...frameworkSlugs,
        ...topMatches.map((item) => item.sourceSlug),
      ]),
    );

    lines.push("## Anti-Slop Reminders");
    if (input.includeExcerpts === true) {
      lines.push(
        "- Keep abstractions minimal, self-documenting (no narrative comments), and obey every YAGNI Stop-Rule.",
      );
      const excerptBlocks = await this.buildPlaybookExcerpts(
        recommendedSlugs,
        topMatches.map((item) => item.patternName),
      );
      if (excerptBlocks.length > 0) {
        lines.push("", "## Playbook Excerpts", "", ...excerptBlocks);
      }
    } else {
      lines.push(
        `- Fetch next in one batch via \`xim_get_knowledge\`: \`${JSON.stringify(recommendedSlugs)}\``,
      );
      lines.push(
        "- Keep abstractions minimal, self-documenting (no narrative comments), and obey every YAGNI Stop-Rule.",
      );
    }

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  }

  private async buildPlaybookExcerpts(
    recommendedSlugs: readonly string[],
    matchedPatternNames: readonly string[],
  ): Promise<readonly string[]> {
    const entries = await this.repository.findManyBySlugs(recommendedSlugs);
    const blocks: string[] = [];

    for (const entry of entries) {
      const bodyLines = entry.content.trim().split(/\r?\n/);
      if (bodyLines.length <= COMPACT_PLAYBOOK_MAX_LINES) {
        blocks.push(`<!-- playbook: ${entry.slug} -->\n${entry.content.trim()}`, "");
        continue;
      }

      if (matchedPatternNames.length > 0) {
        const extracted = extractMarkdownSections(entry.content, matchedPatternNames);
        if (extracted.matchedMarkdown.length > 0) {
          blocks.push(`<!-- playbook: ${entry.slug} -->\n${extracted.matchedMarkdown}`, "");
          continue;
        }
      }

      blocks.push(
        `<!-- playbook: ${entry.slug} -->\n${bodyLines.slice(0, COMPACT_PLAYBOOK_MAX_LINES).join("\n")}`,
        "",
      );
    }

    return blocks;
  }

  private async resolveActiveStack(input: RecommendPatternInput): Promise<{
    readonly languageSlugs: readonly string[];
    readonly frameworkSlugs: readonly string[];
  }> {
    const languageSet = new Set<string>();
    const frameworkSet = new Set<string>();

    if (input.cwd !== undefined && this.stackDetector !== undefined) {
      const detected = await this.stackDetector.detect(input.cwd);
      for (const slug of detected.languageSlugs) {
        languageSet.add(slug);
      }
      for (const slug of detected.frameworkSlugs) {
        frameworkSet.add(slug);
      }
    }

    if (input.language !== undefined) {
      languageSet.add(normalizeLanguageSlug(input.language));
    }
    if (input.framework !== undefined) {
      frameworkSet.add(normalizeFrameworkSlug(input.framework));
    }

    return {
      languageSlugs: Array.from(languageSet),
      frameworkSlugs: Array.from(frameworkSet),
    };
  }
}
