import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorkflowGatewayFactory } from "../../../domain/repository/git-workflow-gateway.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { WorktreeOptions } from "../options/worktree-options.js";

export class WorktreeCommand implements CliCommand {
  public readonly name = "worktree";
  public readonly group = "workflow" as const;
  public readonly summary = "worktree <branch> [folder]";
  public readonly description = "Create or reuse an isolated branch folder off dev";
  public readonly usage = "worktree <branch> [folder] [--cwd <dir>]";
  public readonly options = [
    { flags: "<branch>, -b <name>", description: "Feature/fix branch name (e.g. feat/login)" },
    { flags: "[folder], -p <dir>", description: "Optional destination folder for the worktree" },
    { flags: "--cwd <dir>", description: "Repository path (defaults to current folder)" },
  ] as const;
  public readonly examples = [
    "xim worktree feat/login",
    "xim worktree fix/cache-bug ../my-app-cache",
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createGitGateway: GitWorkflowGatewayFactory;

  public constructor(configLoader: ConfigLoader, createGitGateway: GitWorkflowGatewayFactory) {
    this.configLoader = configLoader;
    this.createGitGateway = createGitGateway;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = WorktreeOptions.fromArgs(args);
      const repoPath = flags.getCwd() ?? process.cwd();
      const { config } = await this.configLoader.load(flags.getConfigPath(), repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);

      const outcome = await gateway.prepareWorktree({
        repoPath,
        branch: flags.getBranch(),
        worktreePath: flags.getWorktreePath(),
      });

      process.stdout.write(`${gitCommitService.formatWorktreeReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim worktree", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }
}
