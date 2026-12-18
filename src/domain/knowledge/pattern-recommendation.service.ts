import type { KnowledgeRepository } from "./knowledge.repository.js";
import { markdownSectionService } from "./markdown-section.service.js";
import { projectStackService, type ProjectStackDetector } from "./project-stack.service.js";

const COMPACT_PLAYBOOK_MAX_LINES = 45;
const DEFAULT_RECOMMENDATION_LIMIT = 4;

export interface RecommendPatternRequest {
  readonly taskOrSmell: string;
  readonly cwd?: string;
  readonly language?: string;
  readonly framework?: string;
  readonly limit?: number;
  readonly includeExcerpts?: boolean;
}

export class PatternRecommendationService {
  public async buildPatternRecommendationReport(
    request: RecommendPatternRequest,
    repository: KnowledgeRepository,
    stackDetector?: ProjectStackDetector,
  ): Promise<string> {
    const { languageSlugs, frameworkSlugs } = await this.resolveActiveStack(request, stackDetector);
    const maxResults = request.limit ?? DEFAULT_RECOMMENDATION_LIMIT;

    const recommendations = await repository.recommendPatterns({
      problemDescription: request.taskOrSmell,
      languageSlugs,
      frameworkSlugs,
    });
    const topMatches = recommendations.slice(0, maxResults);

    const lines = [`# Pattern Recommendations for: "${request.taskOrSmell}"`];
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
    if (request.includeExcerpts === true) {
      lines.push(
        "- Keep abstractions minimal, self-documenting (no narrative comments), and obey every YAGNI Stop-Rule.",
      );
      const excerptBlocks = await this.buildPlaybookExcerpts(
        repository,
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

    return lines.join("\n");
  }

  private async resolveActiveStack(
    request: RecommendPatternRequest,
    stackDetector?: ProjectStackDetector,
  ): Promise<{
    readonly languageSlugs: readonly string[];
    readonly frameworkSlugs: readonly string[];
  }> {
    const languageSet = new Set<string>();
    const frameworkSet = new Set<string>();

    if (request.cwd !== undefined && stackDetector !== undefined) {
      const detected = await stackDetector.detect(request.cwd);
      for (const slug of detected.languageSlugs) {
        languageSet.add(slug);
      }
      for (const slug of detected.frameworkSlugs) {
        frameworkSet.add(slug);
      }
    }

    if (request.language !== undefined) {
      languageSet.add(projectStackService.normalizeLanguageSlug(request.language));
    }
    if (request.framework !== undefined) {
      frameworkSet.add(projectStackService.normalizeFrameworkSlug(request.framework));
    }

    return {
      languageSlugs: Array.from(languageSet),
      frameworkSlugs: Array.from(frameworkSet),
    };
  }

  private async buildPlaybookExcerpts(
    repository: KnowledgeRepository,
    recommendedSlugs: readonly string[],
    matchedPatternNames: readonly string[],
  ): Promise<readonly string[]> {
    const entries = await repository.findManyBySlugs(recommendedSlugs);
    const blocks: string[] = [];

    for (const entry of entries) {
      const bodyLines = entry.content.trim().split(/\r?\n/);
      if (bodyLines.length <= COMPACT_PLAYBOOK_MAX_LINES) {
        blocks.push(`<!-- playbook: ${entry.slug} -->\n${entry.content.trim()}`, "");
        continue;
      }

      if (matchedPatternNames.length > 0) {
        const extracted = markdownSectionService.extractMarkdownSections(
          entry.content,
          matchedPatternNames,
        );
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
}

export const patternRecommendationService = new PatternRecommendationService();

export const buildPatternRecommendationReport = (
  request: RecommendPatternRequest,
  repository: KnowledgeRepository,
  stackDetector?: ProjectStackDetector,
): Promise<string> =>
  patternRecommendationService.buildPatternRecommendationReport(request, repository, stackDetector);
