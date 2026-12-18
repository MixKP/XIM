import {
  COMMIT_TYPES,
  formatCommitReceipt,
  parseHumanCommitInput,
  type CommitType,
  type GitCommitGatewayFactory,
} from "../../domain/git/git-commit.js";
import type { ConfigLoader } from "../../domain/setup/config.js";
import type { CliCommand } from "../cli-command.js";
import { readRequiredFlagValue } from "../cli-flag-reader.js";

interface ParsedCommitFlags {
  readonly type: CommitType;
  readonly scope?: string;
  readonly subject: string;
  readonly body?: string;
  readonly footer?: string;
  readonly isBreaking: boolean;
  readonly branch?: string;
  readonly files: readonly string[];
  readonly cwd?: string;
  readonly configPath?: string;
}

const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);

function isCommitType(value: string): value is CommitType {
  return COMMIT_TYPE_SET.has(value);
}

function parseCommitFlags(args: readonly string[]): ParsedCommitFlags {
  let type: CommitType | undefined;
  let scope: string | undefined;
  let subject: string | undefined;
  let body: string | undefined;
  let footer: string | undefined;
  let isBreaking = false;
  let branch: string | undefined;
  const files: string[] = [];
  let cwd: string | undefined;
  let configPath: string | undefined;
  const positionalTokens: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--breaking") {
      isBreaking = true;
    } else if (token === "--type" || token === "-t") {
      const nextValue = readRequiredFlagValue(args, index, token);
      if (!isCommitType(nextValue)) {
        throw new Error(`--type must be one of: ${COMMIT_TYPES.join(", ")}`);
      }
      type = nextValue;
      index += 1;
    } else if (token === "--scope" || token === "-s") {
      scope = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--subject" || token === "-m") {
      subject = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--body") {
      body = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--footer") {
      footer = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--branch" || token === "-b") {
      branch = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--file" || token === "-f") {
      files.push(readRequiredFlagValue(args, index, token));
      index += 1;
    } else if (token === "--cwd") {
      cwd = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token === "--config") {
      configPath = readRequiredFlagValue(args, index, token);
      index += 1;
    } else if (token !== undefined && !token.startsWith("-")) {
      positionalTokens.push(token);
    } else {
      throw new Error(`Unknown option for 'xim commit': ${token}`);
    }
  }

  const parsedHeader = parseHumanCommitInput(positionalTokens, type, scope, subject, isBreaking);

  return {
    type: parsedHeader.type,
    scope: parsedHeader.scope,
    subject: parsedHeader.subject,
    body,
    footer,
    isBreaking: parsedHeader.isBreaking,
    branch,
    files,
    cwd,
    configPath,
  };
}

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
      const flags = parseCommitFlags(args);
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
