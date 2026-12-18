export type VerificationSeverity = "error" | "warning";

export type VerificationRuleId =
  | "banned-filename"
  | "secret-file"
  | "conflict-marker"
  | "lint-or-type-suppression"
  | "unsafe-any-or-assertion"
  | "i-prefixed-interface"
  | "cli-adapter-import"
  | "hexagonal-boundary-violation"
  | "hardcoded-secret"
  | "dangerous-code-execution"
  | "excessive-file-length"
  | "excessive-parameter-count"
  | "deep-nesting-complexity"
  | "markdown-lint";

export interface ChangeViolation {
  readonly ruleId: VerificationRuleId;
  readonly severity: VerificationSeverity;
  readonly filePath: string;
  readonly lineNumber?: number;
  readonly detail: string;
}

export interface VerifyChangesRequest {
  readonly repoPath: string;
  readonly shouldCheckStagedOnly?: boolean;
}

export type VerifyChangesOutcome =
  | {
      readonly status: "clean";
      readonly inspectedFileCount: number;
    }
  | {
      readonly status: "violations";
      readonly inspectedFileCount: number;
      readonly violations: readonly ChangeViolation[];
    };
