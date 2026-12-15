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

export interface FormattedCommitMessage {
  readonly header: string;
  readonly fullMessage: string;
}

export interface GitCommitGateway {
  commit(request: CommitRequest): Promise<CommitOutcome>;
}

export type GitCommitGatewayFactory = (workflowConfig: GitWorkflowConfig) => GitCommitGateway;

export function formatCommitReceipt(outcome: CommitOutcome): string {
  if (outcome.status === "noop") {
    return `noop [${outcome.branch}] nothing to commit`;
  }
  const fileLabel = outcome.stagedFileCount === 1 ? "file" : "files";
  return `ok ${outcome.shortSha} [${outcome.branch}] ${outcome.header} (${outcome.stagedFileCount} ${fileLabel})`;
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
