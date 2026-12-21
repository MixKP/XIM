import type { SemverImpact } from "./git-commit.js";

export interface ParsedSemver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

export interface ResolveSemverTagRequest {
  readonly packageVersion: string;
  readonly existingTags: readonly string[];
  readonly latestReachableTag?: string | null;
  readonly commitMessagesSinceTag: readonly string[];
}

export interface ResolvedSemverTag {
  readonly version: string;
  readonly tag: string;
  readonly bumpKind: SemverImpact;
  readonly shouldCreateTag: boolean;
}
