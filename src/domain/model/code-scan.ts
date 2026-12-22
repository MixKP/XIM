export type ScanIssueCategory = "security" | "bug" | "code-smell" | "architecture";

export type ScanIssueSeverity = "critical" | "high" | "medium" | "low";

export type SonarRating = "A" | "B" | "C" | "D" | "E";

export type QualityGateStatus = "PASSED" | "FAILED";

export interface CodeScanFinding {
  readonly ruleId: string;
  readonly category: ScanIssueCategory;
  readonly severity: ScanIssueSeverity;
  readonly owaspCategory?: string;
  readonly filePath: string;
  readonly lineNumber?: number;
  readonly message: string;
}

export interface ScannableFile {
  readonly relativePath: string;
  readonly content: string;
}

export interface CodeScanRequest {
  readonly rootPath: string;
  readonly targetPaths?: readonly string[];
  readonly shouldIncludeTests?: boolean;
  readonly shouldFailOnMedium?: boolean;
}

export interface CodeScanSummary {
  readonly scannedFileCount: number;
  readonly totalLinesOfCode: number;
  readonly securityCount: number;
  readonly bugCount: number;
  readonly codeSmellCount: number;
  readonly architectureCount: number;
  readonly securityRating: SonarRating;
  readonly reliabilityRating: SonarRating;
  readonly maintainabilityRating: SonarRating;
  readonly qualityGate: QualityGateStatus;
}

export interface CodeScanReport {
  readonly rootPath: string;
  readonly summary: CodeScanSummary;
  readonly findings: readonly CodeScanFinding[];
}

export interface LexicalToken {
  readonly kind: "word" | "op" | "punct";
  readonly value: string;
  readonly line: number;
  readonly offset: number;
}
