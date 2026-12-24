import { codeScanReportService } from "../../../domain/class/scan/code-scan-report-service.js";
import type { WorkspaceCodeScanner } from "../../../domain/interface/workspace-code-scanner.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { ScanOptions } from "../options/scan-options.js";

export class ScanCommand implements CliCommand {
  public readonly name = "scan";
  public readonly aliases = ["audit"] as const;
  public readonly group = "workflow" as const;
  public readonly summary = "scan [paths...] [--strict]";
  public readonly description =
    "Scan codebase for OWASP Top 10:2025 vulnerabilities, Sonar bugs, cognitive complexity, and code smells";
  public readonly usage = "scan [paths...] [--include-tests] [--strict] [--cwd <dir>]";
  public readonly options = [
    { flags: "--include-tests", description: "Include test files in the static scan" },
    { flags: "--strict", description: "Fail Quality Gate on medium-severity code smells" },
    { flags: "--cwd <dir>", description: "Workspace root path (defaults to current folder)" },
  ] as const;
  public readonly examples = [
    "xim scan",
    "xim scan src --strict",
    "xim audit --cwd ./my-app",
  ] as const;

  private readonly scanner: WorkspaceCodeScanner;

  public constructor(scanner: WorkspaceCodeScanner) {
    this.scanner = scanner;
  }

  public async execute(args: readonly string[]): Promise<number> {
    const parsed = ScanOptions.tryFromArgs(args);
    if (!parsed.ok) {
      process.stderr.write(`${codeScanReportService.formatFailure(parsed.failure)}\n`);
      return 1;
    }

    const options = parsed.options;
    const outcome = await this.scanner.scan({
      rootPath: options.getTargetCwd() ?? process.cwd(),
      targetPaths: options.getTargetPaths(),
      shouldIncludeTests: options.getShouldIncludeTests(),
      shouldFailOnMedium: options.getShouldFailOnMedium(),
    });

    if (outcome.status === "failed") {
      process.stderr.write(`${codeScanReportService.formatFailure(outcome)}\n`);
      return 1;
    }

    const formatted = codeScanReportService.formatReport(outcome.report);
    if (outcome.report.summary.qualityGate === "FAILED") {
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    process.stdout.write(`${formatted}\n`);
    return 0;
  }
}
