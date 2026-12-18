import { gitCommitService } from "../git/git-commit.service.js";
import { pathTextService } from "../shared/path-text.service.js";
import type {
  ChangeViolation,
  VerifyChangesOutcome,
  VerifyChangesRequest,
} from "./change-verification.model.js";

export interface ChangeVerifier {
  verify(request: VerifyChangesRequest): Promise<VerifyChangesOutcome>;
}

export type ChangeVerifierFactory = () => ChangeVerifier;

const BANNED_FILENAME_PATTERN =
  /^(?:utils|helpers|common|shared|misc)\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;

const CODE_FILE_EXTENSION_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java)$/i;
const TYPESCRIPT_FILE_EXTENSION_PATTERN = /\.tsx?$/i;
const DOMAIN_SOURCE_PATH_PATTERN = /(?:^|\/)src\/domain\/.+\.ts$/;
const CLI_SOURCE_PATH_PATTERN = /(?:^|\/)src\/cli\/.+\.ts$/;
const MCP_SOURCE_PATH_PATTERN = /(?:^|\/)src\/mcp\/.+\.ts$/;
const ADAPTER_SOURCE_PATH_PATTERN = /(?:^|\/)src\/adapters\/.+\.ts$/;

const FORBIDDEN_DOMAIN_IMPORT_PATTERN =
  /from\s+["'](?:node:|@modelcontextprotocol\/|[^"']*(?:adapters|cli|mcp)\/|[^"']*\/(?:bin|index)\.js["'])/;
const FORBIDDEN_CLI_BOUNDARY_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*mcp\/|[^"']*\/(?:bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_MCP_IMPORT_PATTERN =
  /from\s+["'](?:[^"']*(?:adapters|cli)\/|[^"']*\/(?:bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_ADAPTER_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:cli|mcp)\/|[^"']*\/(?:bin|index)\.js["'])/;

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

export class ChangeVerificationService {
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
    if (CLI_SOURCE_PATH_PATTERN.test(normalizedPath) && lineContent.includes("adapters/")) {
      return {
        ruleId: "cli-adapter-import",
        severity: "error",
        filePath,
        lineNumber,
        detail: "CLI layer must not import from adapters/; depend only on domain ports.",
      };
    }

    if (
      DOMAIN_SOURCE_PATH_PATTERN.test(normalizedPath) &&
      FORBIDDEN_DOMAIN_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Core domain layer must not import node:*, MCP SDK, adapters/, cli/, mcp/, or bin/index.",
      };
    }

    if (
      CLI_SOURCE_PATH_PATTERN.test(normalizedPath) &&
      FORBIDDEN_CLI_BOUNDARY_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Inbound CLI layer must not import mcp/, MCP SDK, bin/index, or direct fs/os/process/http I/O.",
      };
    }

    if (
      MCP_SOURCE_PATH_PATTERN.test(normalizedPath) &&
      FORBIDDEN_MCP_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail:
          "Inbound MCP layer must not import adapters/, cli/, bin/index, or direct fs/os/process/http I/O.",
      };
    }

    if (
      ADAPTER_SOURCE_PATH_PATTERN.test(normalizedPath) &&
      FORBIDDEN_ADAPTER_IMPORT_PATTERN.test(lineContent)
    ) {
      return {
        ruleId: "hexagonal-boundary-violation",
        severity: "error",
        filePath,
        lineNumber,
        detail: "Outbound adapter layer must not import Inbound cli/, mcp/, MCP SDK, or bin/index.",
      };
    }

    return null;
  }
}

export const changeVerificationService = new ChangeVerificationService();

export const analyzeChangedFilePath = (filePath: string): readonly ChangeViolation[] =>
  changeVerificationService.analyzeChangedFilePath(filePath);

export const analyzeAddedCodeLine = (
  filePath: string,
  lineNumber: number,
  lineContent: string,
): readonly ChangeViolation[] =>
  changeVerificationService.analyzeAddedCodeLine(filePath, lineNumber, lineContent);

export const hasErrorSeverityViolations = (outcome: VerifyChangesOutcome): boolean =>
  changeVerificationService.hasErrorSeverityViolations(outcome);

export const formatVerificationReceipt = (outcome: VerifyChangesOutcome): string =>
  changeVerificationService.formatVerificationReceipt(outcome);
