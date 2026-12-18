export interface RequirementCheckItem {
  readonly id: string;
  readonly label: string;
  readonly isRequired: boolean;
  readonly isAvailable: boolean;
  readonly versionOrDetail?: string;
  readonly installHint?: string;
}

export interface EnvironmentAuditResult {
  readonly items: readonly RequirementCheckItem[];
  readonly detectedClientTargets: readonly string[];
  readonly isReadyForSetup: boolean;
  readonly missingRequiredItems: readonly RequirementCheckItem[];
}
