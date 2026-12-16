import {
  formatVerificationReceipt,
  hasErrorSeverityViolations,
  type ChangeVerifier,
} from "../../domain/change-verification.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

export class VerifyCommand implements CliCommand {
  public readonly name = "verify";
  public readonly description =
    "Scan Git changes for anti-slop, secret, conflict-marker, and layer violations";
  public readonly usage = "verify [--staged] [--cwd <dir>]";

  private readonly verifier: ChangeVerifier;

  public constructor(verifier: ChangeVerifier) {
    this.verifier = verifier;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let shouldCheckStagedOnly = false;
    let targetCwd: string | undefined;

    try {
      for (let index = 0; index < args.length; index += 1) {
        const token = args[index];
        if (token === "--staged") {
          shouldCheckStagedOnly = true;
        } else if (token === "--cwd") {
          targetCwd = readRequiredFlagValue(args, index, "--cwd");
          index += 1;
        } else {
          throw new Error(`Unknown option for 'xim verify': ${token}`);
        }
      }

      const outcome = await this.verifier.verify({
        repoPath: targetCwd ?? process.cwd(),
        shouldCheckStagedOnly,
      });

      const receipt = formatVerificationReceipt(outcome);
      if (hasErrorSeverityViolations(outcome)) {
        process.stderr.write(`${receipt}\n`);
        return 1;
      }

      process.stdout.write(`${receipt}\n`);
      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}
