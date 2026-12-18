import {
  COMMIT_TYPES,
  parseHumanCommitInput,
  type CommitType,
} from "../../domain/git/git-commit.js";
import { CliArgScanner } from "../shared/cli-arg-scanner.js";

const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);

function isCommitType(value: string): value is CommitType {
  return COMMIT_TYPE_SET.has(value);
}

export class CommitOptions {
  #type: CommitType;
  #scope: string | undefined;
  #subject: string;
  #body: string | undefined;
  #footer: string | undefined;
  #isBreaking = false;
  #branch: string | undefined;
  readonly #files: string[] = [];
  #cwd: string | undefined;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    let rawType: CommitType | undefined;
    let rawSubject: string | undefined;
    const positionalTokens: string[] = [];
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--breaking") {
        this.#isBreaking = true;
      } else if (token === "--type" || token === "-t") {
        const nextValue = scanner.readRequiredValue(token);
        if (!isCommitType(nextValue)) {
          throw new Error(`--type must be one of: ${COMMIT_TYPES.join(", ")}`);
        }
        rawType = nextValue;
      } else if (token === "--scope" || token === "-s") {
        this.#scope = scanner.readRequiredValue(token);
      } else if (token === "--subject" || token === "-m") {
        rawSubject = scanner.readRequiredValue(token);
      } else if (token === "--body") {
        this.#body = scanner.readRequiredValue(token);
      } else if (token === "--footer") {
        this.#footer = scanner.readRequiredValue(token);
      } else if (token === "--branch" || token === "-b") {
        this.#branch = scanner.readRequiredValue(token);
      } else if (token === "--file" || token === "-f") {
        this.#files.push(scanner.readRequiredValue(token));
      } else if (token === "--cwd") {
        this.#cwd = scanner.readRequiredValue(token);
      } else if (token === "--config") {
        this.#configPath = scanner.readRequiredValue(token);
      } else if (!token.startsWith("-")) {
        positionalTokens.push(token);
      } else {
        throw new Error(`Unknown option for 'xim commit': ${token}`);
      }
    }

    const parsedHeader = parseHumanCommitInput(
      positionalTokens,
      rawType,
      this.#scope,
      rawSubject,
      this.#isBreaking,
    );
    this.#type = parsedHeader.type;
    this.#scope = parsedHeader.scope;
    this.#subject = parsedHeader.subject;
    this.#isBreaking = parsedHeader.isBreaking;
  }

  public static fromArgs(args: readonly string[]): CommitOptions {
    return new CommitOptions(args);
  }

  public get type(): CommitType {
    return this.#type;
  }

  public get scope(): string | undefined {
    return this.#scope;
  }

  public get subject(): string {
    return this.#subject;
  }

  public get body(): string | undefined {
    return this.#body;
  }

  public get footer(): string | undefined {
    return this.#footer;
  }

  public get isBreaking(): boolean {
    return this.#isBreaking;
  }

  public get branch(): string | undefined {
    return this.#branch;
  }

  public get files(): readonly string[] {
    return this.#files;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
