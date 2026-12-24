import { pathTextService } from "../foundation/path-text-service.js";
import {
  COMMIT_TYPES,
  type CommitMaintenanceClassification,
  type CommitOutcome,
  type CommitRequest,
  type CommitType,
  type FormattedCommitMessage,
  type MaintenanceCategory,
  type MergeBranchOutcome,
  type ParsedHumanCommitHeader,
  type PrepareWorktreeOutcome,
  type SemverImpact,
} from "../../model/git-commit.js";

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

const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);
const CONVENTIONAL_HEADER_PREFIX_PATTERN =
  /^(feat|fix|refactor|docs|style|perf|test|build|ci|chore)(?:\(([^)\r\n]+)\))?(!)?[ \t]*:/i;
const BREAKING_FOOTER_PATTERN = /(?:^|\n)BREAKING[ -]CHANGE:\s*\S/;

const MAINTENANCE_BY_COMMIT_TYPE: Readonly<Record<CommitType, MaintenanceCategory>> = {
  fix: "corrective",
  build: "adaptive",
  ci: "adaptive",
  chore: "adaptive",
  feat: "perfective",
  perf: "perfective",
  refactor: "preventive",
  test: "preventive",
  docs: "preventive",
  style: "preventive",
};

const SEMVER_BY_COMMIT_TYPE: Readonly<Record<CommitType, SemverImpact>> = {
  feat: "minor",
  fix: "patch",
  perf: "patch",
  build: "patch",
  refactor: "none",
  test: "none",
  docs: "none",
  style: "none",
  ci: "none",
  chore: "none",
};

const SUBJECT_INFERENCE_RULES: ReadonlyArray<{
  readonly pattern: RegExp;
  readonly type: CommitType;
}> = [
  { pattern: /^(?:fix|bug|hotfix|resolve|crash|defect|regression)\b/, type: "fix" },
  { pattern: /^(?:perf|optimi[sz]e|performance|speed\s+up)\b/, type: "perf" },
  { pattern: /^(?:build|upgrade|bump|deps?|dependenc(?:y|ies))\b/, type: "build" },
  { pattern: /^(?:ci|pipeline|workflow|github\s+actions?)\b/, type: "ci" },
  { pattern: /^(?:chore|release|config)\b/, type: "chore" },
  { pattern: /^(?:docs?|readme|adr|changelog)\b/, type: "docs" },
  { pattern: /^(?:tests?|spec|coverage|bva)\b/, type: "test" },
  { pattern: /^(?:refactor|rename|extract|simplify|cleanup|decouple)\b/, type: "refactor" },
];

const parseConventionalHeaderLine = (
  rawMessage: string,
): {
  readonly matchedType: string;
  readonly matchedScope: string | undefined;
  readonly hasBang: boolean;
  readonly matchedSubject: string;
} | null => {
  if (rawMessage.includes("\n") || rawMessage.includes("\r")) {
    return null;
  }
  const prefixMatch = CONVENTIONAL_HEADER_PREFIX_PATTERN.exec(rawMessage);
  if (prefixMatch === null) {
    return null;
  }
  const matchedSubject = rawMessage.slice(prefixMatch[0].length).trim();
  if (matchedSubject.length === 0) {
    return null;
  }
  return {
    matchedType: (prefixMatch[1] ?? "").toLowerCase(),
    matchedScope: prefixMatch[2]?.trim(),
    hasBang: prefixMatch[3] === "!",
    matchedSubject,
  };
};

class GitCommitService {
  public formatCommitReceipt(outcome: CommitOutcome): string {
    if (outcome.status === "noop") {
      return `noop [${outcome.branch}] nothing to commit`;
    }
    const fileLabel = outcome.stagedFileCount === 1 ? "file" : "files";
    return `ok ${outcome.shortSha} [${outcome.branch}] ${outcome.header} (${outcome.stagedFileCount} ${fileLabel})`;
  }

  public formatMergeReceipt(outcome: MergeBranchOutcome): string {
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

  public formatWorktreeReceipt(outcome: PrepareWorktreeOutcome): string {
    const verb = outcome.status === "created" ? "created" : "reused";
    return `ok ${outcome.shortSha} [${outcome.branch}] worktree ${verb} at ${outcome.worktreePath} (base: ${outcome.baseBranch})`;
  }

  public findBlockedSecretFiles(filePaths: readonly string[]): readonly string[] {
    const blocked: string[] = [];

    for (const filePath of filePaths) {
      const baseName = pathTextService.extractPathBaseName(filePath);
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

  public parseHumanCommitInput(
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
        this.isValidCommitType(firstToken)
      ) {
        resolvedType = firstToken;
        rawMessage = positionalTokens.slice(1).join(" ").trim();
      } else {
        rawMessage = positionalTokens.join(" ").trim();
      }
    }

    const parsedHeader = parseConventionalHeaderLine(rawMessage);
    if (parsedHeader !== null) {
      const { matchedType, matchedScope, hasBang, matchedSubject } = parsedHeader;

      if (resolvedType === undefined && this.isValidCommitType(matchedType)) {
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
      type: resolvedType ?? this.inferCommitTypeFromSubject(rawMessage),
      scope: resolvedScope,
      subject: rawMessage,
      isBreaking,
    };
  }

  public formatConventionalCommit(request: CommitRequest): FormattedCommitMessage {
    const strippedSubject = this.stripDuplicateCommitPrefix(request.subject.trim(), request.type);
    const normalizedSubject = pathTextService.trimTrailingCharacter(strippedSubject, ".").trim();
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

  public classifyMaintenanceAndSemver(input: {
    readonly type: CommitType;
    readonly isBreaking?: boolean;
    readonly footer?: string;
  }): CommitMaintenanceClassification {
    const hasBreakingFooter =
      input.footer !== undefined && BREAKING_FOOTER_PATTERN.test(input.footer.trim());
    const isBreakingChange = input.isBreaking === true || hasBreakingFooter;
    return {
      maintenanceCategory: MAINTENANCE_BY_COMMIT_TYPE[input.type],
      semverImpact: isBreakingChange ? "major" : SEMVER_BY_COMMIT_TYPE[input.type],
      recommendedBranchPrefix: input.type === "style" ? "refactor" : input.type,
      requiresHumanReleaseApproval: isBreakingChange,
    };
  }

  private isValidCommitType(value: string): value is CommitType {
    return COMMIT_TYPE_SET.has(value);
  }

  private stripDuplicateCommitPrefix(subject: string, commitType: CommitType): string {
    return subject.replace(COMMIT_TYPE_PREFIX_PATTERNS[commitType], "").trim();
  }

  private inferCommitTypeFromSubject(subject: string): CommitType {
    const lower = subject.trim().toLowerCase();
    return SUBJECT_INFERENCE_RULES.find((rule) => rule.pattern.test(lower))?.type ?? "feat";
  }
}

export const gitCommitService = new GitCommitService();
