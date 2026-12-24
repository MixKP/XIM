import type { ChangeViolation, VerifyChangesOutcome } from "../../model/change-verification.js";
import { codeMetricsService } from "./code-metrics-service.js";
import { gitCommitService } from "../git/git-commit-service.js";
import { pathTextService } from "../foundation/path-text-service.js";

const BANNED_FILENAME_PATTERN =
  /^(?:utils|helpers|common|shared|misc)\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;

const CODE_FILE_EXTENSION_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;
const MARKDOWN_FILE_EXTENSION_PATTERN = /\.mdx?$/i;
const TYPESCRIPT_FILE_EXTENSION_PATTERN = /\.tsx?$/i;

const isHexagonalLayerTypeScriptPath = (
  normalizedPath: string,
  layerName: "domain" | "cli" | "mcp" | "adapters",
): boolean => {
  if (
    !normalizedPath.endsWith(".ts") ||
    normalizedPath.includes("\n") ||
    normalizedPath.includes("\r")
  ) {
    return false;
  }
  const rootPrefix = `src/${layerName}/`;
  if (normalizedPath.startsWith(rootPrefix)) {
    return normalizedPath.length > rootPrefix.length + 3;
  }
  const nestedSegment = `/src/${layerName}/`;
  const nestedIndex = normalizedPath.indexOf(nestedSegment);
  return nestedIndex !== -1 && normalizedPath.length > nestedIndex + nestedSegment.length + 3;
};

const FORBIDDEN_DOMAIN_IMPORT_PATTERN =
  /from\s+["'](?:node:|@modelcontextprotocol\/|[^"']*(?:adapters|cli|mcp)\/|[^"']*\/(?:main|bin|index)\.js["'])/;
const FORBIDDEN_CLI_BOUNDARY_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*mcp\/|[^"']*\/(?:main|bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_MCP_IMPORT_PATTERN =
  /from\s+["'](?:[^"']*(?:adapters|cli)\/|[^"']*\/(?:main|bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_ADAPTER_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:cli|mcp)\/|[^"']*\/(?:main|bin|index)\.js["'])/;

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

const MARKDOWNLINT_SUPPRESSION_PATTERN =
  /^\s*<!--\s*markdownlint-disable(?:-file|-line|-next-line)?\b/i;

const I_PREFIXED_INTERFACE_PATTERN = /^\s*(?:export\s+)?interface\s+I[A-Z][A-Za-z0-9]*/;
const UNSAFE_ANY_OR_ASSERTION_PATTERN = /(?::\s*any\b|\bas\s+(?!const\b)[A-Z][A-Za-z0-9_]*)/;

const HARDCODED_SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\b(?:sk-(?:live|proj)-[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
];

const DANGEROUS_EXECUTION_PATTERNS: readonly RegExp[] = [
  /(?:^|[^.\w$])eval\s*\(/,
  /\bnew\s+Function\s*\(/,
  /\bshell\s*:\s*true\b/,
  /\bshell\s*=\s*True\b/,
  /(?:^|[^.\w$])exec(?:Sync)?\s*\(\s*`[^`]*\$\{/,
];

class ChangeVerificationService {
  public analyzeChangedFilePath(filePath: string): readonly ChangeViolation[] {
    const violations: ChangeViolation[] = [];
    const baseName = pathTextService.extractPathBaseName(filePath);

    if (BANNED_FILENAME_PATTERN.test(baseName)) {
      violations.push({
        ruleId: "banned-filename",
        severity: "error",
        filePath,
        detail: `Junk-drawer filename '${baseName}' violates naming conventions; use a domain-specific module name.`,
      });
    }

    const blockedSecrets = gitCommitService.findBlockedSecretFiles([filePath]);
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

  public analyzeAddedCodeLine(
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

    if (HARDCODED_SECRET_PATTERNS.some((pattern) => pattern.test(lineContent))) {
      violations.push({
        ruleId: "hardcoded-secret",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Hardcoded credential or private key detected; load secrets from environment or a secret manager.",
      });
    }

    if (
      MARKDOWN_FILE_EXTENSION_PATTERN.test(normalizedPath) &&
      MARKDOWNLINT_SUPPRESSION_PATTERN.test(lineContent)
    ) {
      violations.push({
        ruleId: "lint-or-type-suppression",
        severity: "error",
        filePath,
        lineNumber,
        detail: "Lint or type-check suppression directive detected (Zero Broken Windows).",
      });
    }

    if (!CODE_FILE_EXTENSION_PATTERN.test(normalizedPath)) {
      return violations;
    }

    if (DANGEROUS_EXECUTION_PATTERNS.some((pattern) => pattern.test(lineContent))) {
      violations.push({
        ruleId: "dangerous-code-execution",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Dangerous dynamic code execution or shell-injection pattern detected; use parameterized APIs or execFile argument arrays.",
      });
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

    const boundaryViolation = this.detectHexagonalBoundaryViolation(
      normalizedPath,
      filePath,
      lineNumber,
      lineContent,
    );
    if (boundaryViolation !== null) {
      violations.push(boundaryViolation);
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

  public analyzeCodeFileMetrics(filePath: string, fileContent: string): readonly ChangeViolation[] {
    return codeMetricsService.analyzeCodeFileMetrics(filePath, fileContent);
  }

  public hasErrorSeverityViolations(outcome: VerifyChangesOutcome): boolean {
    if (outcome.status === "clean") {
      return false;
    }
    return outcome.violations.some((violation) => violation.severity === "error");
  }

  public formatVerificationReceipt(outcome: VerifyChangesOutcome): string {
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
      lines.push(
        `- [${violation.severity}] (${violation.ruleId}) ${location}: ${violation.detail}`,
      );
    }

    return lines.join("\n");
  }

  private detectHexagonalBoundaryViolation(
    normalizedPath: string,
    filePath: string,
    lineNumber: number,
    lineContent: string,
  ): ChangeViolation | null {
    const isCliSource = isHexagonalLayerTypeScriptPath(normalizedPath, "cli");
    if (isCliSource && lineContent.includes("adapters/")) {
      return {
        ruleId: "cli-adapter-import",
        severity: "error",
        filePath,
        lineNumber,
        detail: "CLI layer must not import from adapters/; depend only on domain ports.",
      };
    }

    if (
      isHexagonalLayerTypeScriptPath(normalizedPath, "domain") &&
      FORBIDDEN_DOMAIN_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Core domain layer must not import node:*, MCP SDK, adapters/, cli/, mcp/, or main/index.",
      };
    }

    if (isCliSource && FORBIDDEN_CLI_BOUNDARY_IMPORT_PATTERN.test(lineContent)) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Inbound CLI layer must not import mcp/, MCP SDK, main/index, or direct fs/os/process/http I/O.",
      };
    }

    if (
      isHexagonalLayerTypeScriptPath(normalizedPath, "mcp") &&
      FORBIDDEN_MCP_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Inbound MCP layer must not import adapters/, cli/, main/index, or direct fs/os/process/http I/O.",
      };
    }

    if (
      isHexagonalLayerTypeScriptPath(normalizedPath, "adapters") &&
      FORBIDDEN_ADAPTER_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Outbound adapter layer must not import Inbound cli/, mcp/, MCP SDK, or main/index.",
      };
    }

    return null;
  }
}

export const changeVerificationService = new ChangeVerificationService();
