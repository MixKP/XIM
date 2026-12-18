import {
  COMMIT_TYPES,
  formatCommitReceipt,
  type GitCommitGatewayFactory,
} from "../../domain/git/git-commit.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { CommitOptions } from "../options/commit.options.js";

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
  private readonly createGitGateway: GitCommitGatewayFactory;

  public constructor(configLoader: ConfigLoader, createGitGateway: GitCommitGatewayFactory) {
    this.configLoader = configLoader;
    this.createGitGateway = createGitGateway;
  }

  public async execute(args: readonly string[]): Promise<number> {
    try {
      const flags = CommitOptions.fromArgs(args);
      const repoPath = flags.cwd ?? process.cwd();
      const { config } = await this.configLoader.load(flags.configPath, repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);

      const outcome = await gateway.commit({
        repoPath,
        type: flags.type,
        scope: flags.scope,
        subject: flags.subject,
        body: flags.body,
        footer: flags.footer,
        isBreaking: flags.isBreaking,
        branch: flags.branch,
        files: flags.files.length > 0 ? flags.files : undefined,
      });

      process.stdout.write(`${formatCommitReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}
