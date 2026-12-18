export interface ExtractedMarkdownSections {
  readonly matchedMarkdown: string;
  readonly matchedHeadings: readonly string[];
  readonly availableHeadings: readonly string[];
}

interface MarkdownSectionBlock {
  readonly heading: string;
  readonly lines: string[];
}

const HEADING_PATTERN = /^#{2,3}\s+(.+)$/;
const FENCE_PATTERN = /^(?:```|~~~)/;
const BOLD_LIST_ITEM_PATTERN = /^\s*(?:\d+\.|-)\s+\*\*([^*]+)\*\*/;

export class MarkdownSectionService {
  public extractMarkdownSections(
    markdownBody: string,
    sectionQueries: readonly string[],
  ): ExtractedMarkdownSections {
    const cleanedQueries = sectionQueries
      .map((query) => query.trim())
      .filter((query) => query.length > 0);
    const { preambleLines, sections } = this.parseSections(markdownBody);
    const availableHeadings = sections.map((section) => section.heading);

    if (cleanedQueries.length === 0) {
      return {
        matchedMarkdown: markdownBody.trim(),
        matchedHeadings: availableHeadings,
        availableHeadings,
      };
    }

    const matchedSections = sections.filter((section) =>
      cleanedQueries.some((query) => this.doesTextMatchQuery(section.heading, query)),
    );

    const titleLine = preambleLines.find((line) => line.startsWith("# "));

    if (matchedSections.length > 0) {
      const blocks = matchedSections.map((section) => section.lines.join("\n").trim());
      const outputParts = titleLine !== undefined ? [titleLine, ...blocks] : blocks;
      return {
        matchedMarkdown: outputParts.join("\n\n").trim(),
        matchedHeadings: matchedSections.map((section) => section.heading),
        availableHeadings,
      };
    }

    const boldMatches = this.extractMatchingBoldItems(sections, cleanedQueries);
    if (boldMatches.lines.length > 0) {
      const outputParts =
        titleLine !== undefined ? [titleLine, boldMatches.lines.join("\n")] : boldMatches.lines;
      return {
        matchedMarkdown: outputParts.join("\n\n").trim(),
        matchedHeadings: boldMatches.labels,
        availableHeadings,
      };
    }

    return {
      matchedMarkdown: "",
      matchedHeadings: [],
      availableHeadings,
    };
  }

  private normalizeText(value: string): string {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  private doesTextMatchQuery(candidate: string, query: string): boolean {
    const normalizedCandidate = this.normalizeText(candidate);
    const normalizedQuery = this.normalizeText(query);
    if (normalizedQuery.length === 0) {
      return false;
    }
    if (normalizedCandidate.includes(normalizedQuery)) {
      return true;
    }
    const queryTokens = normalizedQuery.split(" ").filter((token) => token.length >= 2);
    if (queryTokens.length === 0) {
      return false;
    }
    return queryTokens.every((token) => normalizedCandidate.includes(token));
  }

  private parseSections(markdownBody: string): {
    readonly preambleLines: readonly string[];
    readonly sections: readonly MarkdownSectionBlock[];
  } {
    const rawLines = markdownBody.replace(/\r\n/g, "\n").split("\n");
    const preambleLines: string[] = [];
    const sections: MarkdownSectionBlock[] = [];
    let currentSection: MarkdownSectionBlock | null = null;
    let isInsideFence = false;

    for (const line of rawLines) {
      const trimmed = line.trim();
      if (FENCE_PATTERN.test(trimmed)) {
        isInsideFence = !isInsideFence;
      }

      if (!isInsideFence) {
        const headingMatch = HEADING_PATTERN.exec(line);
        if (headingMatch !== null) {
          const headingText = (headingMatch[1] ?? "").trim();
          currentSection = { heading: headingText, lines: [line] };
          sections.push(currentSection);
          continue;
        }
      }

      if (currentSection === null) {
        preambleLines.push(line);
      } else {
        currentSection.lines.push(line);
      }
    }

    return { preambleLines, sections };
  }

  private extractMatchingBoldItems(
    sections: readonly MarkdownSectionBlock[],
    queries: readonly string[],
  ): { readonly lines: readonly string[]; readonly labels: readonly string[] } {
    const matchedLines: string[] = [];
    const matchedLabels: string[] = [];

    for (const section of sections) {
      let isInsideFence = false;
      for (const line of section.lines) {
        if (FENCE_PATTERN.test(line.trim())) {
          isInsideFence = !isInsideFence;
          continue;
        }
        if (isInsideFence) {
          continue;
        }
        const boldMatch = BOLD_LIST_ITEM_PATTERN.exec(line);
        if (boldMatch === null) {
          continue;
        }
        const label = (boldMatch[1] ?? "").replace(/:$/, "").trim();
        const isMatched = queries.some((query) => this.doesTextMatchQuery(label, query));
        if (isMatched) {
          matchedLines.push(line);
          matchedLabels.push(label);
        }
      }
    }

    return { lines: matchedLines, labels: matchedLabels };
  }
}

export const markdownSectionService = new MarkdownSectionService();

export const extractMarkdownSections = (
  markdownBody: string,
  sectionQueries: readonly string[],
): ExtractedMarkdownSections =>
  markdownSectionService.extractMarkdownSections(markdownBody, sectionQueries);
