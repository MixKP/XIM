export interface DetectedStack {
  readonly workspacePath: string;
  readonly languageSlugs: readonly string[];
  readonly frameworkSlugs: readonly string[];
  readonly signals: readonly string[];
}
