export type MarkdownRuleOptionMap = Readonly<Record<string, unknown>>;

export type MarkdownRuleSetting = boolean | MarkdownRuleOptionMap;

export type MarkdownLintConfig = Readonly<Record<string, MarkdownRuleSetting | undefined>>;

export interface MarkdownLintIssue {
  readonly lineNumber: number;
  readonly ruleCode: string;
  readonly ruleAliases: readonly string[];
  readonly description: string;
  readonly detail: string | null;
}

export interface MarkdownRuleDefinition {
  readonly aliases: readonly string[];
  readonly description: string;
}

export interface ResolvedMarkdownRuleSetting {
  readonly isEnabled: boolean;
  readonly options: MarkdownRuleOptionMap | null;
}

export interface ParsedFenceOpening {
  readonly fenceChar: string;
  readonly fenceLen: number;
  readonly infoString: string;
}

export interface ParsedAtxHeading {
  readonly kind: "valid" | "missing-space";
  readonly level: number;
  readonly leadingSpaces: number;
  readonly hasMultipleSpaces: boolean;
  readonly text: string;
}

export interface MarkdownDocumentStructure {
  readonly lines: readonly string[];
  readonly hasTrailingNewline: boolean;
  readonly lineEnding: string;
  readonly frontmatterEndIndex: number;
  readonly bodyStartIndex: number;
  readonly isFenceLineFlags: readonly boolean[];
  readonly isFenceOpenFlags: readonly boolean[];
  readonly isFenceCloseFlags: readonly boolean[];
  readonly fenceOpenings: ReadonlyMap<number, ParsedFenceOpening>;
}

export const MARKDOWN_RULE_DEFINITIONS: Readonly<Record<string, MarkdownRuleDefinition>> = {
  MD001: {
    aliases: ["heading-increment"],
    description: "Heading levels should only increment by one level at a time",
  },
  MD009: { aliases: ["no-trailing-spaces"], description: "Trailing spaces" },
  MD010: { aliases: ["no-hard-tabs"], description: "Hard tabs" },
  MD012: { aliases: ["no-multiple-blanks"], description: "Multiple consecutive blank lines" },
  MD013: { aliases: ["line-length"], description: "Line length" },
  MD018: {
    aliases: ["no-missing-space-atx"],
    description: "No space after hash on atx style heading",
  },
  MD019: {
    aliases: ["no-multiple-space-atx"],
    description: "Multiple spaces after hash on atx style heading",
  },
  MD022: {
    aliases: ["blanks-around-headings"],
    description: "Headings should be surrounded by blank lines",
  },
  MD023: {
    aliases: ["heading-start-left"],
    description: "Headings must start at the beginning of the line",
  },
  MD024: {
    aliases: ["no-duplicate-heading"],
    description: "Multiple headings with the same content",
  },
  MD025: {
    aliases: ["single-title", "single-h1"],
    description: "Multiple top-level headings in the same document",
  },
  MD031: {
    aliases: ["blanks-around-fences"],
    description: "Fenced code blocks should be surrounded by blank lines",
  },
  MD032: {
    aliases: ["blanks-around-lists"],
    description: "Lists should be surrounded by blank lines",
  },
  MD040: {
    aliases: ["fenced-code-language"],
    description: "Fenced code blocks should have a language specified",
  },
  MD041: {
    aliases: ["first-line-heading", "first-line-h1"],
    description: "First line in a file should be a top-level heading",
  },
  MD047: {
    aliases: ["single-trailing-newline"],
    description: "Files should end with a single newline character",
  },
};

export const DEFAULT_MARKDOWN_LINT_CONFIG: MarkdownLintConfig = {
  default: true,
  MD013: false,
  MD024: {
    siblings_only: true,
  },
  MD025: {
    front_matter_title: "",
  },
  MD060: false,
};
