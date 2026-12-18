import { formatMergeReceipt, type GitWorkflowGatewayFactory } from "../../domain/git/git-commit.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

interface ParsedMergeFlags {
  readonly branch?: string;
  readonly shouldDeleteBranch: boolean;
  readonly cwd?: string;
  readonly configPath?: string;
}

function parseMergeFlags(args: readonly string[]): ParsedMergeFlags {
  let branch: string | undefined;
  let shouldDeleteBranch = false;
  let cwd: string | undefined;
  let configPath: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--delete-branch" || token === "-d") {
      shouldDeleteBranch = true;
    } else if (token === "--branch" || token === "-b") {
      branch = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--cwd") {
      cwd = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token !== undefined && !token.startsWith("-") && branch === undefined) {
      branch = token;
    } else {
      throw new Error(`Unknown option for 'xim merge': ${token}`);
    }
  }

  return { branch, shouldDeleteBranch, cwd, configPath };
}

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
      const flags = parseMergeFlags(args);
      const repoPath = flags.cwd ?? process.cwd();
      const { config } = await this.configLoader.load(flags.configPath, repoPath);
      const gateway = this.createGitGateway(config.gitWorkflow);

      const outcome = await gateway.mergeIntoDev({
        repoPath,
        branch: flags.branch,
        shouldDeleteBranch: flags.shouldDeleteBranch,
      });

      const receipt = formatMergeReceipt(outcome);
      if (outcome.status === "conflict") {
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
