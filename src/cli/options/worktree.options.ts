import type { CliArgScanner } from "../shared/cli-arg-scanner.service.js";
import { BaseCliOptions } from "./base-cli.options.js";

const MISSING_BRANCH_MESSAGE = "Branch name is required. Example: xim worktree feat/login";

export class WorktreeOptions extends BaseCliOptions {
  private branch = "";
  private worktreePath: string | undefined;
  private cwd: string | undefined;
  private configPath: string | undefined;

  public constructor(args?: readonly string[]) {
    super();
    if (args !== undefined) {
      this.parseArgs(args);
    }
  }

  public static fromArgs(args: readonly string[]): WorktreeOptions {
    return new WorktreeOptions(args);
  }

  public getBranch(): string {
    return this.branch;
  }

  public setBranch(branch: string): void {
    if (branch.trim().length === 0) {
      throw new Error(MISSING_BRANCH_MESSAGE);
    }
    this.branch = branch;
  }

  public getWorktreePath(): string | undefined {
    return this.worktreePath;
  }

  public setWorktreePath(worktreePath: string | undefined): void {
    this.worktreePath = worktreePath;
  }

  public getCwd(): string | undefined {
    return this.cwd;
  }

  public setCwd(cwd: string | undefined): void {
    this.cwd = cwd;
  }

  public getConfigPath(): string | undefined {
    return this.configPath;
  }

  public setConfigPath(configPath: string | undefined): void {
    this.configPath = configPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "--branch" || token === "-b") {
      this.setBranch(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--path" || token === "-p") {
      this.setWorktreePath(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--cwd") {
      this.setCwd(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--config") {
      this.setConfigPath(scanner.readRequiredValue(token));
      return;
    }
    if (!token.startsWith("-")) {
      if (this.branch.length === 0) {
        this.setBranch(token);
        return;
      }
      if (this.worktreePath === undefined) {
        this.setWorktreePath(token);
        return;
      }
      throw new Error(`Unexpected argument for 'xim worktree': ${token}`);
    }
    throw new Error(`Unknown option for 'xim worktree': ${token}`);
  }

  protected override finalize(): void {
    if (this.branch.length === 0) {
      throw new Error(MISSING_BRANCH_MESSAGE);
    }
  }
}
