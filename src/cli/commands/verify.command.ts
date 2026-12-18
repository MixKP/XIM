import {
  formatVerificationReceipt,
  hasErrorSeverityViolations,
  type ChangeVerifier,
} from "../../domain/verification/change-verification.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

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
