import { COMMIT_TYPES } from "../../../domain/model/git-commit.js";
import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { GitWorkflowGatewayFactory } from "../../../domain/repository/git-workflow-gateway.js";
import type { ConfigLoader } from "../../../domain/repository/config-loader.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { CommitOptions } from "../options/commit-options.js";

export class CommitCommand implements CliCommand {
  public readonly name = "commit";
  public readonly aliases = ["save"] as const;
  public readonly group = "workflow" as const;
  public readonly summary = 'commit "<message>" [-b feat/x]';
  public readonly description = "Save a Conventional Commit with branch and secret guardrails";
  public readonly usage =
    'commit "<message>" [--branch feat/x] [--type <t>] [--scope <s>] [--file <path>]';
  public readonly options = [
    { flags: '"<message>"', description: 'Plain message, "type(scope): msg", or "<type> <msg>"' },
    {
      flags: "--branch, -b <name>",
      description: "Target branch (e.g. feat/login), created from dev",
    },
    { flags: "--type, -t <type>", description: `Commit type: ${COMMIT_TYPES.join(", ")}` },
    { flags: "--scope, -s <scope>", description: "Optional commit scope" },
    { flags: "--file, -f <path>", description: "Stage specific file(s) instead of all changes" },
    { flags: "--breaking", description: "Mark commit as a breaking change" },
  ] as const;
  public readonly examples = [
    'xim save "add user login" -b feat/login',
    'xim commit "fix(auth): handle expired token"',
    'xim commit docs "update readme guide"',
    'xim commit --type feat --scope git --subject "add worktree command"',
  ] as const;

  private readonly configLoader: ConfigLoader;
  private readonly createGitGateway: GitWorkflowGatewayFactory;

  public constructor(configLoader: ConfigLoader, createGitGateway: GitWorkflowGatewayFactory) {
    this.configLoader = configLoader;
    this.createGitGateway = createGitGateway;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = CommitOptions.fromArgs(args);
      const repoPath = flags.getCwd() ?? process.cwd();
      const { config } = await this.configLoader.load(flags.getConfigPath(), repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);
      const selectedFiles = flags.getFiles();

      const outcome = await gateway.commit({
        repoPath,
        type: flags.getType(),
        scope: flags.getScope(),
        subject: flags.getSubject(),
        body: flags.getBody(),
        footer: flags.getFooter(),
        isBreaking: flags.getIsBreaking(),
        branch: flags.getBranch(),
        files: selectedFiles.length > 0 ? selectedFiles : undefined,
      });

      process.stdout.write(`${gitCommitService.formatCommitReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim commit", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }
  }
}
