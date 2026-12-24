import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorkflowGatewayFactory } from "../../../domain/repository/git-workflow-gateway.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { MergeOptions } from "../options/merge-options.js";

export class MergeCommand implements CliCommand {
  public readonly name = "merge";
  public readonly aliases = ["ship"] as const;
  public readonly group = "workflow" as const;
  public readonly summary = "merge [branch] [-d]";
  public readonly description = "Rebase a feature/fix branch onto dev and fast-forward merge";
  public readonly usage = "merge [branch] [--delete-branch] [--cwd <dir>]";
  public readonly options = [
    { flags: "[branch], -b <name>", description: "Branch to merge into dev (defaults to current)" },
    { flags: "--delete-branch, -d", description: "Delete local branch after merging into dev" },
    { flags: "--cwd <dir>", description: "Repository or worktree path" },
  ] as const;
  public readonly examples = [
    "xim merge -d",
    "xim ship feat/login -d",
    "xim merge --branch feat/login --delete-branch",
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createGitGateway: GitWorkflowGatewayFactory;

  public constructor(configLoader: ConfigLoader, createGitGateway: GitWorkflowGatewayFactory) {
    this.configLoader = configLoader;
    this.createGitGateway = createGitGateway;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = MergeOptions.fromArgs(args);
      const repoPath = flags.getCwd() ?? process.cwd();
      const { config } = await this.configLoader.load(flags.getConfigPath(), repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);

      const outcome = await gateway.mergeIntoDev({
        repoPath,
        branch: flags.getBranch(),
        shouldDeleteBranch: flags.getShouldDeleteBranch(),
      });

      const receipt = gitCommitService.formatMergeReceipt(outcome);
      if (outcome.status === "conflict") {
        process.stderr.write(`${receipt}\n`);
        return 1;
      }

      process.stdout.write(`${receipt}\n`);
      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim merge", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }
}
