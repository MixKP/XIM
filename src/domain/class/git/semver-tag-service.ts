import { COMMIT_TYPES, type CommitType, type SemverImpact } from "../../model/git-commit.js";
import type {
  ParsedSemver,
  ResolvedSemverTag,
  ResolveSemverTagRequest,
} from "../../model/semver-tag.js";
import { gitCommitService } from "./git-commit-service.js";

const SEMVER_PATTERN = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const CONVENTIONAL_HEADER_PATTERN =
  /^(feat|fix|refactor|docs|style|perf|test|build|ci|chore)(?:\([^)\r\n]+\))?(!)?\s*:\s*\S/im;
const BREAKING_FOOTER_PATTERN = /(?:^|\r?\n)BREAKING[ -]CHANGE:\s+\S/;
const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);

const IMPACT_RANK: Readonly<Record<SemverImpact, number>> = {
  none: 0,
  patch: 1,
  minor: 2,
  major: 3,
};

const isCommitType = (value: string): value is CommitType => COMMIT_TYPE_SET.has(value);

class SemverTagService {
  public parseSemver(rawVersionOrTag: string): ParsedSemver | null {
    const match = SEMVER_PATTERN.exec(rawVersionOrTag.trim());
    if (match === null) {
      return null;
    }

    const major = Number.parseInt(match[1] ?? "", 10);
    const minor = Number.parseInt(match[2] ?? "", 10);
    const patch = Number.parseInt(match[3] ?? "", 10);
    if (Number.isNaN(major) || Number.isNaN(minor) || Number.isNaN(patch)) {
      return null;
    }

    return { major, minor, patch };
  }

  public formatSemver(parsed: ParsedSemver): string {
    return `${parsed.major}.${parsed.minor}.${parsed.patch}`;
  }

  public compareSemver(left: ParsedSemver, right: ParsedSemver): number {
    if (left.major !== right.major) {
      return left.major > right.major ? 1 : -1;
    }
    if (left.minor !== right.minor) {
      return left.minor > right.minor ? 1 : -1;
    }
    if (left.patch !== right.patch) {
      return left.patch > right.patch ? 1 : -1;
    }
    return 0;
  }

  public detectCommitBump(commitMessages: readonly string[]): SemverImpact {
    let highestImpact: SemverImpact = "none";

    for (const rawMessage of commitMessages) {
      const impact = this.classifyCommitMessage(rawMessage);
      if (IMPACT_RANK[impact] > IMPACT_RANK[highestImpact]) {
        highestImpact = impact;
      }
      if (highestImpact === "major") {
        return "major";
      }
    }

    return highestImpact;
  }

  public applyBump(base: ParsedSemver, bumpKind: SemverImpact): ParsedSemver {
    switch (bumpKind) {
      case "major":
        return { major: base.major + 1, minor: 0, patch: 0 };
      case "minor":
        return { major: base.major, minor: base.minor + 1, patch: 0 };
      case "patch":
        return { major: base.major, minor: base.minor, patch: base.patch + 1 };
      case "none":
        return base;
    }
  }

  public resolveNextTag(request: ResolveSemverTagRequest): ResolvedSemverTag {
    const packageSemver = this.parseSemver(request.packageVersion);
    if (packageSemver === null) {
      throw new Error(`Invalid package.json SemVer version '${request.packageVersion}'.`);
    }

    const existingTagSet = this.buildNormalizedTagSet(request.existingTags);
    const baseline = this.resolveBaselineSemver(request.latestReachableTag, request.existingTags);

    if (baseline === null) {
      const version = this.formatSemver(packageSemver);
      const tag = `v${version}`;
      return {
        version,
        tag,
        bumpKind: "none",
        shouldCreateTag: !existingTagSet.has(tag),
      };
    }

    const bumpKind = this.detectCommitBump(request.commitMessagesSinceTag);
    if (bumpKind === "none") {
      const target = this.compareSemver(packageSemver, baseline) > 0 ? packageSemver : baseline;
      const version = this.formatSemver(target);
      const tag = `v${version}`;
      return {
        version,
        tag,
        bumpKind,
        shouldCreateTag: !existingTagSet.has(tag),
      };
    }

    const bumped = this.applyBump(baseline, bumpKind);
    let candidate = this.compareSemver(packageSemver, bumped) > 0 ? packageSemver : bumped;
    while (existingTagSet.has(`v${this.formatSemver(candidate)}`)) {
      candidate = this.applyBump(candidate, "patch");
    }

    const version = this.formatSemver(candidate);
    return {
      version,
      tag: `v${version}`,
      bumpKind,
      shouldCreateTag: true,
    };
  }

  private classifyCommitMessage(rawMessage: string): SemverImpact {
    const trimmed = rawMessage.trim();
    if (trimmed.length === 0) {
      return "none";
    }

    const hasBreakingFooter = BREAKING_FOOTER_PATTERN.test(trimmed);
    const headerMatch = CONVENTIONAL_HEADER_PATTERN.exec(trimmed);
    if (headerMatch === null) {
      return hasBreakingFooter ? "major" : "none";
    }

    const rawType = (headerMatch[1] ?? "").toLowerCase();
    if (!isCommitType(rawType)) {
      return hasBreakingFooter ? "major" : "none";
    }

    const isBreakingHeader = headerMatch[2] === "!";
    return gitCommitService.classifyMaintenanceAndSemver({
      type: rawType,
      isBreaking: isBreakingHeader || hasBreakingFooter,
    }).semverImpact;
  }

  private buildNormalizedTagSet(existingTags: readonly string[]): ReadonlySet<string> {
    const normalized = new Set<string>();
    for (const rawTag of existingTags) {
      const parsed = this.parseSemver(rawTag);
      if (parsed !== null) {
        normalized.add(`v${this.formatSemver(parsed)}`);
      }
    }
    return normalized;
  }

  private resolveBaselineSemver(
    latestReachableTag: string | null | undefined,
    existingTags: readonly string[],
  ): ParsedSemver | null {
    const reachable =
      latestReachableTag !== undefined && latestReachableTag !== null
        ? this.parseSemver(latestReachableTag)
        : null;
    if (reachable !== null) {
      return reachable;
    }

    let highestExisting: ParsedSemver | null = null;
    for (const rawTag of existingTags) {
      const parsed = this.parseSemver(rawTag);
      if (parsed === null) {
        continue;
      }
      if (highestExisting === null || this.compareSemver(parsed, highestExisting) > 0) {
        highestExisting = parsed;
      }
    }
    return highestExisting;
  }
}

export const semverTagService = new SemverTagService();
