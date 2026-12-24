import type {
  CodeScanFailure,
  CodeScanFinding,
  CodeScanReport,
  CodeScanSummary,
  QualityGateStatus,
  ScanIssueSeverity,
  ScannableFile,
  SonarRating,
} from "../../model/code-scan.js";
import { umlEdgeOverlapAuditService } from "../architecture/uml-edge-overlap-audit-service.js";
import { owaspRuleService } from "./owasp-rule-service.js";
import { sonarSmellService } from "./sonar-smell-service.js";
import { trustworthyAiRuleService } from "./trustworthy-ai-rule-service.js";

const TEST_FILE_PATTERN = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[A-Za-z0-9]+$/i;

const SEVERITY_ORDER: Readonly<Record<ScanIssueSeverity, number>> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const computeSeverityRating = (findings: readonly CodeScanFinding[]): SonarRating => {
  if (findings.length === 0) {
    return "A";
  }
  let highest: ScanIssueSeverity = "low";
  for (const item of findings) {
    if (SEVERITY_ORDER[item.severity] < SEVERITY_ORDER[highest]) {
      highest = item.severity;
    }
  }
  switch (highest) {
    case "critical":
      return "E";
    case "high":
      return "D";
    case "medium":
      return "C";
    case "low":
      return "B";
  }
};

const computeMaintainabilityRating = (
  smellFindings: readonly CodeScanFinding[],
  scannedFileCount: number,
): SonarRating => {
  if (smellFindings.length === 0) {
    return "A";
  }
  const hasHighOrCritical = smellFindings.some(
    (item) => item.severity === "critical" || item.severity === "high",
  );
  if (hasHighOrCritical) {
    return "D";
  }
  const denominator = Math.max(1, scannedFileCount);
  const ratio = smellFindings.length / denominator;
  if (ratio <= 0.5) {
    return "A";
  }
  if (ratio <= 1.5) {
    return "B";
  }
  if (ratio <= 3) {
    return "C";
  }
  return "D";
};

const deduplicateAndSortFindings = (
  findings: readonly CodeScanFinding[],
): readonly CodeScanFinding[] => {
  const seen = new Set<string>();
  const unique: CodeScanFinding[] = [];
  for (const item of findings) {
    const key = `${item.ruleId}|${item.filePath}|${item.lineNumber ?? 0}|${item.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique.sort((left, right) => {
    if (SEVERITY_ORDER[left.severity] !== SEVERITY_ORDER[right.severity]) {
      return SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity];
    }
    if (left.filePath !== right.filePath) {
      return left.filePath.localeCompare(right.filePath);
    }
    return (left.lineNumber ?? 0) - (right.lineNumber ?? 0);
  });
};

const evaluateQualityGate = (
  findings: readonly CodeScanFinding[],
  shouldFailOnMedium: boolean,
): QualityGateStatus => {
  for (const item of findings) {
    if (item.severity === "critical" || item.severity === "high") {
      return "FAILED";
    }
    if (shouldFailOnMedium && item.severity === "medium") {
      return "FAILED";
    }
  }
  return "PASSED";
};

class CodeScanReportService {
  public analyzeFiles(
    rootPath: string,
    files: readonly ScannableFile[],
    shouldFailOnMedium = false,
  ): CodeScanReport {
    const rawFindings: CodeScanFinding[] = [];
    let totalLinesOfCode = 0;

    for (const file of files) {
      const normalizedPath = file.relativePath.replace(/\\/g, "/");
      const isTestFile = TEST_FILE_PATTERN.test(normalizedPath);
      totalLinesOfCode += file.content.length === 0 ? 0 : file.content.split(/\r?\n/).length;

      if (normalizedPath.toLowerCase().endsWith(".drawio")) {
        rawFindings.push(
          ...umlEdgeOverlapAuditService.auditDrawioXmlUmlEdges(normalizedPath, file.content),
        );
        continue;
      }

      rawFindings.push(...owaspRuleService.analyzeFile(normalizedPath, file.content));
      rawFindings.push(...sonarSmellService.analyzeFile(normalizedPath, file.content, isTestFile));
      rawFindings.push(
        ...trustworthyAiRuleService.analyzeFile(normalizedPath, file.content, isTestFile),
      );
    }

    const findings = deduplicateAndSortFindings(rawFindings);
    const securityFindings = findings.filter((item) => item.category === "security");
    const bugFindings = findings.filter((item) => item.category === "bug");
    const smellFindings = findings.filter((item) => item.category === "code-smell");
    const archFindings = findings.filter((item) => item.category === "architecture");
    const trustAssessment = trustworthyAiRuleService.computeTrustAssessment(findings);

    const summary: CodeScanSummary = {
      scannedFileCount: files.length,
      totalLinesOfCode,
      securityCount: securityFindings.length,
      bugCount: bugFindings.length,
      codeSmellCount: smellFindings.length,
      architectureCount: archFindings.length,
      securityRating: computeSeverityRating(securityFindings),
      reliabilityRating: computeSeverityRating(bugFindings),
      maintainabilityRating: computeMaintainabilityRating(
        [...smellFindings, ...archFindings],
        files.length,
      ),
      trustScore: trustAssessment.trustScore,
      trustVerdict: trustAssessment.trustVerdict,
      qualityGate: evaluateQualityGate(findings, shouldFailOnMedium),
    };

    return {
      rootPath,
      summary,
      findings,
    };
  }

  public formatFailure(failure: CodeScanFailure): string {
    return [
      `Scan Failed [${failure.code}]`,
      `Location: ${failure.location}`,
      `Reason: ${failure.reason}`,
      `Hint: ${failure.hint}`,
    ].join("\n");
  }

  public formatReport(report: CodeScanReport): string {
    const { summary, findings } = report;
    const lines = [
      `Quality Gate: ${summary.qualityGate}`,
      `Target: ${report.rootPath}`,
      `Scope: ${summary.scannedFileCount} files, ${summary.totalLinesOfCode} LOC`,
      `Ratings: Security=${summary.securityRating} | Reliability=${summary.reliabilityRating} | Maintainability=${summary.maintainabilityRating}`,
      `Trustworthy AI: ${summary.trustScore}/100 (${summary.trustVerdict})`,
      `Findings: security=${summary.securityCount}, bugs=${summary.bugCount}, code-smells=${summary.codeSmellCount}, architecture=${summary.architectureCount}`,
    ];

    if (findings.length === 0) {
      lines.push("Result: 0 issues detected.");
      return lines.join("\n");
    }

    lines.push("");
    for (const item of findings) {
      const location =
        item.lineNumber !== undefined ? `${item.filePath}:${item.lineNumber}` : item.filePath;
      const owaspSuffix = item.owaspCategory !== undefined ? ` [${item.owaspCategory}]` : "";
      lines.push(
        `- [${item.severity.toUpperCase()}] (${item.ruleId})${owaspSuffix} ${location}: ${item.message}`,
      );
      if (item.codeSnippet !== undefined && item.codeSnippet.length > 0) {
        lines.push(`  Code: ${item.codeSnippet}`);
      }
      lines.push(`  Hint: ${item.hint}`);
    }

    return lines.join("\n");
  }
}

export const codeScanReportService = new CodeScanReportService();
