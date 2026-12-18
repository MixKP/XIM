import {
  formatWorktreeReceipt,
  type GitWorkflowGatewayFactory,
} from "../../domain/git/git-commit.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

interface ParsedWorktreeFlags {
  readonly branch: string;
  readonly worktreePath?: string;
  readonly cwd?: string;
  readonly configPath?: string;
}

function parseWorktreeFlags(args: readonly string[]): ParsedWorktreeFlags {
  let branch: string | undefined;
  let worktreePath: string | undefined;
  let cwd: string | undefined;
  let configPath: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--branch" || token === "-b") {
      branch = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--path" || token === "-p") {
      worktreePath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--cwd") {
      cwd = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token !== undefined && !token.startsWith("-")) {
      if (branch === undefined) {
        branch = token;
      } else if (worktreePath === undefined) {
        worktreePath = token;
      } else {
        throw new Error(`Unexpected argument for 'xim worktree': ${token}`);
      }
    } else {
      throw new Error(`Unknown option for 'xim worktree': ${token}`);
    }
  }

  if (!branch) {
    throw new Error("Branch name is required. Example: xim worktree feat/login");
  }

  return { branch, worktreePath, cwd, configPath };
}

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
      const flags = parseWorktreeFlags(args);
      const repoPath = flags.cwd ?? process.cwd();
      const { config } = await this.configLoader.load(flags.configPath, repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);

      const outcome = await gateway.prepareWorktree({
        repoPath,
        branch: flags.branch,
        worktreePath: flags.worktreePath,
      });

      process.stdout.write(`${formatWorktreeReceipt(outcome)}\n`);
      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}
