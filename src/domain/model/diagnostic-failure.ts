export type DiagnosticFailureCode =
  | "invalid-option"
  | "path-not-found"
  | "permission-denied"
  | "address-in-use"
  | "git-repository-error"
  | "protected-branch-or-commit"
  | "path-traversal-blocked"
  | "invalid-configuration"
  | "invalid-diagram-xml"
  | "scaffold-validation-error"
  | "operation-failed";

export interface DiagnosticFailure {
  readonly code: DiagnosticFailureCode;
  readonly location: string;
  readonly reason: string;
  readonly hint: string;
}
