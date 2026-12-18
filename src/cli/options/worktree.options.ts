import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class WorktreeOptions {
  readonly #branch: string;
  #worktreePath: string | undefined;
  #cwd: string | undefined;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    let branch: string | undefined;
    const scanner = new CliArgScanner(args);

    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--branch" || token === "-b") {
        branch = scanner.readRequiredValue(token);
      } else if (token === "--path" || token === "-p") {
        this.#worktreePath = scanner.readRequiredValue(token);
      } else if (token === "--cwd") {
        this.#cwd = scanner.readRequiredValue(token);
      } else if (token === "--config") {
        this.#configPath = scanner.readRequiredValue(token);
      } else if (!token.startsWith("-")) {
        if (branch === undefined) {
          branch = token;
        } else if (this.#worktreePath === undefined) {
          this.#worktreePath = token;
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

    this.#branch = branch;
  }

  public static fromArgs(args: readonly string[]): WorktreeOptions {
    return new WorktreeOptions(args);
  }

  public get branch(): string {
    return this.#branch;
  }

  public get worktreePath(): string | undefined {
    return this.#worktreePath;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
