export const COMMIT_TYPES = [
  "feat",
  "fix",
  "refactor",
  "docs",
  "style",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
] as const;

export type CommitType = (typeof COMMIT_TYPES)[number];

export interface CommitRequest {
  readonly repoPath: string;
  readonly type: CommitType;
  readonly scope?: string;
  readonly subject: string;
  readonly body?: string;
  readonly footer?: string;
  readonly isBreaking?: boolean;
  readonly branch?: string;
  readonly files?: readonly string[];
  readonly allowSecretFiles?: boolean;
}

export type CommitOutcome =
  | {
      readonly status: "committed";
      readonly branch: string;
      readonly shortSha: string;
      readonly header: string;
      readonly stagedFileCount: number;
    }
  | {
      readonly status: "noop";
      readonly branch: string;
      readonly header: string;
      readonly stagedFileCount: 0;
    };

export interface MergeBranchRequest {
  readonly repoPath: string;
  readonly branch?: string;
  readonly shouldDeleteBranch?: boolean;
}

export type MergeBranchOutcome =
  | {
      readonly status: "merged";
      readonly sourceBranch: string;
      readonly targetBranch: string;
      readonly shortSha: string;
      readonly commitCount: number;
      readonly isBranchDeleted: boolean;
    }
  | {
      readonly status: "noop";
      readonly sourceBranch: string;
      readonly targetBranch: string;
      readonly shortSha: string;
      readonly isBranchDeleted: boolean;
    }
  | {
      readonly status: "conflict";
      readonly sourceBranch: string;
      readonly targetBranch: string;
      readonly conflictingFiles: readonly string[];
    };

export interface FormattedCommitMessage {
  readonly header: string;
  readonly fullMessage: string;
}

export interface PrepareWorktreeRequest {
  readonly repoPath: string;
  readonly branch: string;
  readonly worktreePath?: string;
}

export type PrepareWorktreeOutcome =
  | {
      readonly status: "created";
      readonly branch: string;
      readonly baseBranch: string;
      readonly worktreePath: string;
      readonly shortSha: string;
    }
  | {
      readonly status: "reused";
      readonly branch: string;
      readonly baseBranch: string;
      readonly worktreePath: string;
      readonly shortSha: string;
    };

export interface ParsedHumanCommitHeader {
  readonly type: CommitType;
  readonly scope?: string;
  readonly subject: string;
  readonly isBreaking: boolean;
}

export const MAINTENANCE_CATEGORIES = [
  "corrective",
  "adaptive",
  "perfective",
  "preventive",
] as const;

export type MaintenanceCategory = (typeof MAINTENANCE_CATEGORIES)[number];

export const SEMVER_IMPACTS = ["major", "minor", "patch", "none"] as const;

export type SemverImpact = (typeof SEMVER_IMPACTS)[number];

export interface CommitMaintenanceClassification {
  readonly maintenanceCategory: MaintenanceCategory;
  readonly semverImpact: SemverImpact;
  readonly recommendedBranchPrefix: string;
  readonly requiresHumanReleaseApproval: boolean;
}
