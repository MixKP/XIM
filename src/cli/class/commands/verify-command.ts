import { changeVerificationService } from "../../../domain/class/scan/change-verification-service.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { ChangeVerifier } from "../../../domain/interface/change-verifier.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { VerifyOptions } from "../options/verify-options.js";

export class VerifyCommand implements CliCommand {
  public readonly name = "check";
  public readonly aliases = ["verify"] as const;
  public readonly group = "workflow" as const;
  public readonly summary = "check [--staged]";
  public readonly description =
    "Check changed files for anti-slop, secrets, conflict markers, and layer rules";
  public readonly usage = "check [--staged] [--cwd <dir>]";
  public readonly options = [
    { flags: "--staged", description: "Inspect only staged Git changes" },
    { flags: "--cwd <dir>", description: "Repository path (defaults to current folder)" },
  ] as const;
  public readonly examples = [
    "xim check",
    "xim check --staged",
    "xim verify --cwd ./my-app",
  ] as const;

  private readonly verifier: ChangeVerifier;

  public constructor(verifier: ChangeVerifier) {
    this.verifier = verifier;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const options = VerifyOptions.fromArgs(args);

      const outcome = await this.verifier.verify({
        repoPath: options.getTargetCwd() ?? process.cwd(),
        shouldCheckStagedOnly: options.getShouldCheckStagedOnly(),
      });

      const receipt = changeVerificationService.formatVerificationReceipt(outcome);
      if (changeVerificationService.hasErrorSeverityViolations(outcome)) {
        process.stderr.write(`${receipt}\n`);
        return 1;
      }

      process.stdout.write(`${receipt}\n`);
      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim check", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }
}
