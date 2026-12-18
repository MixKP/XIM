export interface RecommendPatternRequest {
  readonly taskOrSmell: string;
  readonly cwd?: string;
  readonly language?: string;
  readonly framework?: string;
  readonly limit?: number;
  readonly includeExcerpts?: boolean;
}
