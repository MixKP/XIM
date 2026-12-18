import type { EnvironmentAuditResult } from "../model/environment-check.js";

export class EnvironmentCheckService {
  public formatEnvironmentAuditReport(audit: EnvironmentAuditResult): string {
    const lines: string[] = ["Checking required packages & tools..."];

    const requiredItems = audit.items.filter((item) => item.isRequired);
    for (const item of requiredItems) {
      const statusBadge = item.isAvailable ? "[OK]" : "[MISSING]";
      const detailSuffix = item.versionOrDetail ? ` (${item.versionOrDetail})` : "";
      lines.push(`  ${statusBadge} ${item.label}${detailSuffix}`);
      if (!item.isAvailable && item.installHint) {
        lines.push(`         -> ${item.installHint}`);
      }
    }

    const availableOptional = audit.items
      .filter((item) => !item.isRequired && item.isAvailable)
      .map((item) => item.id);
    if (availableOptional.length > 0) {
      lines.push(`  [info] Optional stack CLIs ready: ${availableOptional.join(", ")}`);
    }

    if (audit.detectedClientTargets.length > 0) {
      lines.push(`  [info] Detected AI editors: ${audit.detectedClientTargets.join(", ")}`);
    }

    return lines.join("\n");
  }
}

export const environmentCheckService = new EnvironmentCheckService();

export const formatEnvironmentAuditReport = (audit: EnvironmentAuditResult): string =>
  environmentCheckService.formatEnvironmentAuditReport(audit);
