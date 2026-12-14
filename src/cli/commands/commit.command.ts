import { GitCliGateway } from "../../adapters/git-cli.gateway.js";
import { JsonConfigLoader } from "../../adapters/json-config.loader.js";
import { COMMIT_TYPES, type CommitType } from "../../domain/git-commit.js";
import type { CliCommand } from "../cli-command.js";

interface ParsedCommitFlags {
  readonly type?: CommitType;
  readonly scope?: string;
  readonly subject?: string;
  readonly body?: string;
  readonly footer?: string;
  readonly isBreaking: boolean;
  readonly branch?: string;
  readonly files: readonly string[];
  readonly cwd?: string;
  readonly configPath?: string;
}

function isCommitType(value: string): value is CommitType {
  return (COMMIT_TYPES as readonly string[]).includes(value);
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

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === "--breaking") {
      isBreaking = true;
    } else if (token === "--type" || token === "-t") {
      const nextValue = args[index + 1];
      if (!nextValue || !isCommitType(nextValue)) {
        throw new Error(`--type must be one of: ${COMMIT_TYPES.join(", ")}`);
      }
      type = nextValue;
      index += 1;
    } else if (token === "--scope" || token === "-s") {
      scope = args[index + 1];
      index += 1;
    } else if (token === "--subject" || token === "-m") {
      subject = args[index + 1];
      index += 1;
    } else if (token === "--body") {
      body = args[index + 1];
      index += 1;
    } else if (token === "--footer") {
      footer = args[index + 1];
      index += 1;
    } else if (token === "--branch" || token === "-b") {
      branch = args[index + 1];
      index += 1;
    } else if (token === "--file" || token === "-f") {
      const nextValue = args[index + 1];
      if (!nextValue) {
        throw new Error(`${token} requires a file path.`);
      }
      files.push(nextValue);
      index += 1;
    } else if (token === "--cwd") {
      cwd = args[index + 1];
      index += 1;
    } else if (token === "--config") {
      configPath = args[index + 1];
      index += 1;
    } else {
      throw new Error(`Unknown option for 'xim commit': ${token}`);
    }
  }

  return { type, scope, subject, body, footer, isBreaking, branch, files, cwd, configPath };
}

export class CommitCommand implements CliCommand {
  public readonly name = "commit";
  public readonly description =
    "Create a Conventional Commit with minimal output and branch guardrails";
  public readonly usage = "commit --type <type> --subject <msg> [--scope <s>] [--branch feat/x]";

  private readonly configLoader: JsonConfigLoader;

  public constructor(configLoader: JsonConfigLoader) {
    this.configLoader = configLoader;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let flags: ParsedCommitFlags;
    try {
      flags = parseCommitFlags(args);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }

    if (!flags.type || !flags.subject) {
      process.stderr.write(
        'error: --type and --subject are required. Example: xim commit --type feat --scope git --subject "add commit tool"\n',
      );
      return 1;
    }

    const repoPath = flags.cwd ?? process.cwd();
    const { config } = await this.configLoader.load(flags.configPath, repoPath);
    const gateway = new GitCliGateway(config.gitWorkflow);

    try {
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

      if (outcome.status === "noop") {
        process.stdout.write(`noop [${outcome.branch}] nothing to commit\n`);
        return 0;
      }

      const fileLabel = outcome.stagedFileCount === 1 ? "file" : "files";
      process.stdout.write(
        `ok ${outcome.shortSha} [${outcome.branch}] ${outcome.header} (${outcome.stagedFileCount} ${fileLabel})\n`,
      );
      return 0;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`error: ${message}\n`);
      return 1;
    }
  }
}
