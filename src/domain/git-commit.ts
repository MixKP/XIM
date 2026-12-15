import type { GitWorkflowConfig } from "./config.js";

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

export interface GitCommitGateway {
  commit(request: CommitRequest): Promise<CommitOutcome>;
}

export interface GitMergeGateway {
  mergeIntoDev(request: MergeBranchRequest): Promise<MergeBranchOutcome>;
}

export interface GitWorkflowGateway extends GitCommitGateway, GitMergeGateway {}

export type GitCommitGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitCommitGateway;

export type GitWorkflowGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitWorkflowGateway;

export function formatCommitReceipt(outcome: CommitOutcome): string {
  if (outcome.status === "noop") {
    return `noop [${outcome.branch}] nothing to commit`;
  }
  const fileLabel = outcome.stagedFileCount === 1 ? "file" : "files";
  return `ok ${outcome.shortSha} [${outcome.branch}] ${outcome.header} (${outcome.stagedFileCount} ${fileLabel})`;
}

export function formatMergeReceipt(outcome: MergeBranchOutcome): string {
  if (outcome.status === "conflict") {
    const filesSummary =
      outcome.conflictingFiles.length > 0 ? outcome.conflictingFiles.join(", ") : "unknown files";
    return `conflict [${outcome.sourceBranch} -> ${outcome.targetBranch}] rebase aborted; conflicts in: ${filesSummary}`;
  }

  const deletedSuffix = outcome.isBranchDeleted ? " (branch deleted)" : "";
  if (outcome.status === "noop") {
    return `noop [${outcome.sourceBranch} -> ${outcome.targetBranch}] already up to date at ${outcome.shortSha}${deletedSuffix}`;
  }

  const commitLabel = outcome.commitCount === 1 ? "commit" : "commits";
  return `ok ${outcome.shortSha} [${outcome.sourceBranch} -> ${outcome.targetBranch}] rebased & merged (${outcome.commitCount} ${commitLabel})${deletedSuffix}`;
}

export function formatConventionalCommit(request: CommitRequest): FormattedCommitMessage {
  const normalizedSubject = request.subject.trim().replace(/\.+$/, "").trim();
  if (normalizedSubject.length === 0) {
    throw new Error("Commit subject is required.");
  }

  const normalizedScope = request.scope?.trim().replace(/\s+/g, "-") ?? "";
  const scopeSegment = normalizedScope.length > 0 ? `(${normalizedScope})` : "";
  const breakingMarker = request.isBreaking === true ? "!" : "";
  const header = `${request.type}${scopeSegment}${breakingMarker}: ${normalizedSubject}`;

  const sections: string[] = [header];
  const normalizedBody = request.body?.trim();
  if (normalizedBody && normalizedBody.length > 0) {
    sections.push(normalizedBody);
  }

  const normalizedFooter = request.footer?.trim();
  if (request.isBreaking === true) {
    const breakingDetail =
      normalizedFooter && normalizedFooter.length > 0 ? normalizedFooter : normalizedSubject;
    const formattedFooter = breakingDetail.startsWith("BREAKING CHANGE:")
      ? breakingDetail
      : `BREAKING CHANGE: ${breakingDetail}`;
    sections.push(formattedFooter);
  } else if (normalizedFooter && normalizedFooter.length > 0) {
    sections.push(normalizedFooter);
  }

  return {
    header,
    fullMessage: sections.join("\n\n"),
  };
}
