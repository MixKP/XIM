import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { KnowledgeRepository } from "../../domain/knowledge.js";
import type { McpTextResponse, McpTool } from "../mcp-tool.js";

export interface RecommendPatternInput {
  readonly taskOrSmell: string;
}

export class RecommendPatternTool implements McpTool {
  public readonly name = "xim_recommend_pattern";
  public readonly description =
    "Recommend pragmatic Design Patterns and YAGNI stop-rules for a software task or code smell to reduce AI slop before coding.";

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
          taskOrSmell: z
            .string()
            .min(1)
            .describe(
              "Short description of the coding task, axis of variation, or code smell (e.g. 'multiple target installers without growing if-else').",
            ),
        },
      },
      async (input) => this.execute(input),
    );
  }

  public async execute(input: RecommendPatternInput): Promise<McpTextResponse> {
    const recommendations = await this.repository.recommendPatterns(input.taskOrSmell);
    const guardrailsEntry = await this.repository.findBySlug("anti-slop-guardrails");

    const lines = [`# Pattern Recommendations for: "${input.taskOrSmell}"`, ""];

    if (recommendations.length === 0) {
      lines.push("No structured pattern rules are currently defined in configured knowledgeDirs.");
    } else {
      for (const recommendation of recommendations.slice(0, 4)) {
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

    lines.push("## Anti-Slop Reminders");
    if (guardrailsEntry !== null) {
      lines.push(
        "- Avoid junk drawers (`utils.ts`, `helpers.ts`), pass-through wrappers, and `I`-prefixed interfaces.",
      );
      lines.push(
        "- Fetch `anti-slop-guardrails` and `naming-conventions` via `xim_get_knowledge` before writing code.",
      );
    } else {
      lines.push("- Keep abstractions minimal and isolate only real I/O or behavioral boundaries.");
    }

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  }
}
