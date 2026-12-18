import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export class MergeOptions {
  #branch: string | undefined;
  #shouldDeleteBranch = false;
  #cwd: string | undefined;
  #configPath: string | undefined;

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      const token = scanner.nextToken();
      if (token === "--delete-branch" || token === "-d") {
        this.#shouldDeleteBranch = true;
      } else if (token === "--branch" || token === "-b") {
        this.#branch = scanner.readRequiredValue(token);
      } else if (token === "--cwd") {
        this.#cwd = scanner.readRequiredValue(token);
      } else if (token === "--config") {
        this.#configPath = scanner.readRequiredValue(token);
      } else if (!token.startsWith("-") && this.#branch === undefined) {
        this.#branch = token;
      } else {
        throw new Error(`Unknown option for 'xim merge': ${token}`);
      }
    }
  }

  public static fromArgs(args: readonly string[]): MergeOptions {
    return new MergeOptions(args);
  }

  public get branch(): string | undefined {
    return this.#branch;
  }

  public get shouldDeleteBranch(): boolean {
    return this.#shouldDeleteBranch;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get configPath(): string | undefined {
    return this.#configPath;
  }
}
