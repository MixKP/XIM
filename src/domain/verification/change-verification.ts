import { findBlockedSecretFiles } from "../git/git-commit.js";

export type VerificationSeverity = "error" | "warning";

export type VerificationRuleId =
  | "banned-filename"
  | "secret-file"
  | "conflict-marker"
  | "lint-or-type-suppression"
  | "unsafe-any-or-assertion"
  | "i-prefixed-interface"
  | "cli-adapter-import";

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

export interface ChangeVerifier {
  verify(request: VerifyChangesRequest): Promise<VerifyChangesOutcome>;
}

export type ChangeVerifierFactory = () => ChangeVerifier;

const BANNED_FILENAME_PATTERN =
  /^(?:utils|helpers|common|shared|misc)\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;

const CODE_FILE_EXTENSION_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;
const TYPESCRIPT_FILE_EXTENSION_PATTERN = /\.tsx?$/i;
const CLI_SOURCE_PATH_PATTERN = /(?:^|\/)src\/cli\/.+\.ts$/;

const CONFLICT_MARKER_PATTERN = /^(?:<{7}\s|={7}$|>{7}\s)/;

const SUPPRESSION_PATTERNS: readonly RegExp[] = [
  /(?:\/\/|\/\*)\s*@ts-ignore\b/,
  /(?:\/\/|\/\*)\s*@ts-expect-error\b/,
  /(?:\/\/|\/\*)\s*eslint-disable(?:-next-line|-line)?\b/,
  /#\s*type:\s*ignore\b/,
  /#\s*noqa\b/,
  /#\[allow\(/,
  /\/\/\s*nolint\b/,
];

const I_PREFIXED_INTERFACE_PATTERN = /^\s*(?:export\s+)?interface\s+I[A-Z][A-Za-z0-9]*/;
const UNSAFE_ANY_OR_ASSERTION_PATTERN = /(?::\s*any\b|\bas\s+(?!const\b)[A-Z][A-Za-z0-9_]*)/;

function extractFileBaseName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const lastSlash = normalized.lastIndexOf("/");
  return lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
}

export function analyzeChangedFilePath(filePath: string): readonly ChangeViolation[] {
  const violations: ChangeViolation[] = [];
  const baseName = extractFileBaseName(filePath);

  if (BANNED_FILENAME_PATTERN.test(baseName)) {
    violations.push({
      ruleId: "banned-filename",
      severity: "error",
      filePath,
      detail: `Junk-drawer filename '${baseName}' violates naming conventions; use a domain-specific module name.`,
    });
  }

  const blockedSecrets = findBlockedSecretFiles([filePath]);
  if (blockedSecrets.length > 0) {
    violations.push({
      ruleId: "secret-file",
      severity: "error",
      filePath,
      detail: `Potential secret file '${filePath}' must not be committed.`,
    });
  }

  return violations;
}

export function analyzeAddedCodeLine(
  filePath: string,
  lineNumber: number,
  lineContent: string,
): readonly ChangeViolation[] {
  const violations: ChangeViolation[] = [];
  const normalizedPath = filePath.replace(/\\/g, "/");

  if (CONFLICT_MARKER_PATTERN.test(lineContent)) {
    violations.push({
      ruleId: "conflict-marker",
      severity: "error",
      filePath,
      lineNumber,
      detail: "Unresolved Git merge conflict marker detected.",
    });
  }

  if (!CODE_FILE_EXTENSION_PATTERN.test(normalizedPath)) {
    return violations;
  }

  const hasSuppression = SUPPRESSION_PATTERNS.some((pattern) => pattern.test(lineContent));
  if (hasSuppression) {
    violations.push({
      ruleId: "lint-or-type-suppression",
      severity: "error",
      filePath,
      lineNumber,
      detail: "Lint or type-check suppression directive detected (Zero Broken Windows).",
    });
  }

  if (CLI_SOURCE_PATH_PATTERN.test(normalizedPath) && lineContent.includes("adapters/")) {
    violations.push({
      ruleId: "cli-adapter-import",
      severity: "error",
      filePath,
      lineNumber,
      detail: "CLI layer must not import from adapters/; depend only on domain ports.",
    });
  }

  if (TYPESCRIPT_FILE_EXTENSION_PATTERN.test(normalizedPath)) {
    if (I_PREFIXED_INTERFACE_PATTERN.test(lineContent)) {
      violations.push({
        ruleId: "i-prefixed-interface",
        severity: "error",
        filePath,
        lineNumber,
        detail: "Avoid Hungarian 'I'-prefixed interface names; use clean domain names.",
      });
    }

    if (UNSAFE_ANY_OR_ASSERTION_PATTERN.test(lineContent)) {
      violations.push({
        ruleId: "unsafe-any-or-assertion",
        severity: "warning",
        filePath,
        lineNumber,
        detail: "Avoid 'any' or unsafe type assertions; narrow unknown values at boundaries.",
      });
    }
  }

  return violations;
}

export function hasErrorSeverityViolations(outcome: VerifyChangesOutcome): boolean {
  if (outcome.status === "clean") {
    return false;
  }
  return outcome.violations.some((violation) => violation.severity === "error");
}

export function formatVerificationReceipt(outcome: VerifyChangesOutcome): string {
  const fileLabel = outcome.inspectedFileCount === 1 ? "file" : "files";
  if (outcome.status === "clean") {
    return `ok verified ${outcome.inspectedFileCount} ${fileLabel} (0 violations)`;
  }

  const errorCount = outcome.violations.filter((item) => item.severity === "error").length;
  const warningCount = outcome.violations.length - errorCount;
  const lines = [
    `violations detected across ${outcome.inspectedFileCount} ${fileLabel} (errors=${errorCount}, warnings=${warningCount}):`,
  ];

  for (const violation of outcome.violations) {
    const location =
      violation.lineNumber !== undefined
        ? `${violation.filePath}:${violation.lineNumber}`
        : violation.filePath;
    lines.push(`- [${violation.severity}] (${violation.ruleId}) ${location}: ${violation.detail}`);
  }

  return lines.join("\n");
}
