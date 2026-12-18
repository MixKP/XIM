import type { GitWorkflowConfig } from "../setup/config.js";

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

export interface GitCommitGateway {
  commit(request: CommitRequest): Promise<CommitOutcome>;
}

export interface GitMergeGateway {
  mergeIntoDev(request: MergeBranchRequest): Promise<MergeBranchOutcome>;
}

export interface GitWorktreeGateway {
  prepareWorktree(request: PrepareWorktreeRequest): Promise<PrepareWorktreeOutcome>;
}

export interface GitWorkflowGateway extends GitCommitGateway, GitMergeGateway, GitWorktreeGateway {}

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

export function formatWorktreeReceipt(outcome: PrepareWorktreeOutcome): string {
  const verb = outcome.status === "created" ? "created" : "reused";
  return `ok ${outcome.shortSha} [${outcome.branch}] worktree ${verb} at ${outcome.worktreePath} (base: ${outcome.baseBranch})`;
}

const MAX_COMMIT_HEADER_LENGTH = 100;

const SAFE_ENV_FILENAMES: ReadonlySet<string> = new Set([
  ".env.example",
  ".env.sample",
  ".env.template",
  ".env.dist",
  ".env.test",
]);

const BLOCKED_SECRET_BASENAME_PATTERNS: readonly RegExp[] = [
  /^\.env(?:\..+)?$/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /^id_(?:rsa|ed25519)$/i,
  /^credentials\.json$/i,
  /^client_secret.*\.json$/i,
  /^.*service-account.*\.json$/i,
];

function extractBaseName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const lastSlash = normalized.lastIndexOf("/");
  return lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
}

export function findBlockedSecretFiles(filePaths: readonly string[]): readonly string[] {
  const blocked: string[] = [];

  for (const filePath of filePaths) {
    const baseName = extractBaseName(filePath);
    if (SAFE_ENV_FILENAMES.has(baseName.toLowerCase())) {
      continue;
    }
    const isBlocked = BLOCKED_SECRET_BASENAME_PATTERNS.some((pattern) => pattern.test(baseName));
    if (isBlocked) {
      blocked.push(filePath);
    }
  }

  return blocked;
}

const COMMIT_TYPE_PREFIX_PATTERNS: Readonly<Record<CommitType, RegExp>> = {
  feat: /^feat(?:\([^)]+\))?!?\s*:\s*/i,
  fix: /^fix(?:\([^)]+\))?!?\s*:\s*/i,
  refactor: /^refactor(?:\([^)]+\))?!?\s*:\s*/i,
  docs: /^docs(?:\([^)]+\))?!?\s*:\s*/i,
  style: /^style(?:\([^)]+\))?!?\s*:\s*/i,
  perf: /^perf(?:\([^)]+\))?!?\s*:\s*/i,
  test: /^test(?:\([^)]+\))?!?\s*:\s*/i,
  build: /^build(?:\([^)]+\))?!?\s*:\s*/i,
  ci: /^ci(?:\([^)]+\))?!?\s*:\s*/i,
  chore: /^chore(?:\([^)]+\))?!?\s*:\s*/i,
};

function stripDuplicateCommitPrefix(subject: string, commitType: CommitType): string {
  return subject.replace(COMMIT_TYPE_PREFIX_PATTERNS[commitType], "").trim();
}

export interface ParsedHumanCommitHeader {
  readonly type: CommitType;
  readonly scope?: string;
  readonly subject: string;
  readonly isBreaking: boolean;
}

const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);
const CONVENTIONAL_HEADER_PATTERN =
  /^(feat|fix|refactor|docs|style|perf|test|build|ci|chore)(?:\(([^)]+)\))?(!)?\s*:\s*(.+)$/i;

function isValidCommitType(value: string): value is CommitType {
  return COMMIT_TYPE_SET.has(value);
}

function inferCommitTypeFromSubject(subject: string): CommitType {
  const lower = subject.trim().toLowerCase();
  if (/^(?:fix|bug|hotfix|resolve)\b/.test(lower)) {
    return "fix";
  }
  if (/^(?:docs?|readme)\b/.test(lower)) {
    return "docs";
  }
  if (/^(?:tests?|spec)\b/.test(lower)) {
    return "test";
  }
  if (/^(?:refactor|rename|extract|simplify)\b/.test(lower)) {
    return "refactor";
  }
  return "feat";
}

export function parseHumanCommitInput(
  positionalTokens: readonly string[],
  explicitType?: CommitType,
  explicitScope?: string,
  explicitSubject?: string,
  isExplicitBreaking: boolean = false,
): ParsedHumanCommitHeader {
  if (explicitType !== undefined && explicitSubject !== undefined) {
    return {
      type: explicitType,
      scope: explicitScope,
      subject: explicitSubject,
      isBreaking: isExplicitBreaking,
    };
  }

  let resolvedType: CommitType | undefined = explicitType;
  let resolvedScope: string | undefined = explicitScope;
  let isBreaking = isExplicitBreaking;
  let rawMessage = explicitSubject?.trim() ?? "";

  if (rawMessage.length === 0 && positionalTokens.length > 0) {
    const firstToken = (positionalTokens[0] ?? "").trim().toLowerCase();
    if (
      resolvedType === undefined &&
      positionalTokens.length >= 2 &&
      isValidCommitType(firstToken)
    ) {
      resolvedType = firstToken;
      rawMessage = positionalTokens.slice(1).join(" ").trim();
    } else {
      rawMessage = positionalTokens.join(" ").trim();
    }
  }

  const headerMatch = CONVENTIONAL_HEADER_PATTERN.exec(rawMessage);
  if (headerMatch !== null) {
    const matchedType = (headerMatch[1] ?? "").toLowerCase();
    const matchedScope = headerMatch[2]?.trim();
    const hasBang = headerMatch[3] === "!";
    const matchedSubject = (headerMatch[4] ?? "").trim();

    if (resolvedType === undefined && isValidCommitType(matchedType)) {
      resolvedType = matchedType;
    }
    if (resolvedScope === undefined && matchedScope !== undefined && matchedScope.length > 0) {
      resolvedScope = matchedScope;
    }
    if (hasBang) {
      isBreaking = true;
    }
    rawMessage = matchedSubject;
  }

  if (rawMessage.length === 0) {
    throw new Error(
      'Commit message is required. Example: xim commit "add login page" --branch feat/login',
    );
  }

  return {
    type: resolvedType ?? inferCommitTypeFromSubject(rawMessage),
    scope: resolvedScope,
    subject: rawMessage,
    isBreaking,
  };
}

export function formatConventionalCommit(request: CommitRequest): FormattedCommitMessage {
  const strippedSubject = stripDuplicateCommitPrefix(request.subject.trim(), request.type);
  const normalizedSubject = strippedSubject.replace(/\.+$/, "").trim();
  if (normalizedSubject.length === 0) {
    throw new Error("Commit subject is required.");
  }

  const normalizedScope = request.scope?.trim().replace(/\s+/g, "-") ?? "";
  const scopeSegment = normalizedScope.length > 0 ? `(${normalizedScope})` : "";
  const breakingMarker = request.isBreaking === true ? "!" : "";
  const header = `${request.type}${scopeSegment}${breakingMarker}: ${normalizedSubject}`;

  if (header.length > MAX_COMMIT_HEADER_LENGTH) {
    throw new Error(
      `Commit header exceeds ${MAX_COMMIT_HEADER_LENGTH} characters (got ${header.length}). Shorten 'subject' and move details to 'body'.`,
    );
  }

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
