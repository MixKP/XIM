export interface ExtractedMarkdownSections {
  readonly matchedMarkdown: string;
  readonly matchedHeadings: readonly string[];
  readonly availableHeadings: readonly string[];
}
