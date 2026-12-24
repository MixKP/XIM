import { COMMIT_TYPES, type CommitType } from "../../../domain/model/git-commit.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { CliArgScanner } from "../cli-arg-scanner.js";
import { BaseCliOptions } from "./base-cli-options.js";

const COMMIT_TYPE_SET: ReadonlySet<string> = new Set(COMMIT_TYPES);

const isCommitType = (value: string): value is CommitType => {
  return COMMIT_TYPE_SET.has(value);
};

export class CommitOptions extends BaseCliOptions {
  private type: CommitType = "feat";
  private explicitType: CommitType | undefined;
  private scope: string | undefined;
  private subject = "";
  private explicitSubject: string | undefined;
  private body: string | undefined;
  private footer: string | undefined;
  private isBreaking = false;
  private branch: string | undefined;
  private readonly files: string[] = [];
  private cwd: string | undefined;
  private configPath: string | undefined;
  private readonly positionalTokens: string[] = [];

  public constructor(args?: readonly string[]) {
    super();
    if (args !== undefined) {
      this.parseArgs(args);
    }
  }

  public static fromArgs(args: readonly string[]): CommitOptions {
    return new CommitOptions(args);
  }

  public getType(): CommitType {
    return this.type;
  }

  public setType(type: string): void {
    if (!isCommitType(type)) {
      throw new Error(`--type must be one of: ${COMMIT_TYPES.join(", ")}`);
    }
    this.type = type;
  }

  public getScope(): string | undefined {
    return this.scope;
  }

  public setScope(scope: string | undefined): void {
    this.scope = scope;
  }

  public getSubject(): string {
    return this.subject;
  }

  public setSubject(subject: string): void {
    this.subject = subject;
  }

  public getBody(): string | undefined {
    return this.body;
  }

  public setBody(body: string | undefined): void {
    this.body = body;
  }

  public getFooter(): string | undefined {
    return this.footer;
  }

  public setFooter(footer: string | undefined): void {
    this.footer = footer;
  }

  public getIsBreaking(): boolean {
    return this.isBreaking;
  }

  public setIsBreaking(isBreaking: boolean): void {
    this.isBreaking = isBreaking;
  }

  public getBranch(): string | undefined {
    return this.branch;
  }

  public setBranch(branch: string | undefined): void {
    this.branch = branch;
  }

  public getFiles(): readonly string[] {
    return this.files;
  }

  public setFiles(files: readonly string[]): void {
    this.files.splice(0, this.files.length, ...files);
  }

  public addFile(filePath: string): void {
    this.files.push(filePath);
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
    if (token === "--breaking") {
      this.setIsBreaking(true);
      return;
    }
    if (token === "--type" || token === "-t") {
      this.setType(scanner.readRequiredValue(token));
      this.explicitType = this.type;
      return;
    }
    if (token === "--scope" || token === "-s") {
      this.setScope(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--subject" || token === "-m") {
      this.setSubject(scanner.readRequiredValue(token));
      this.explicitSubject = this.subject;
      return;
    }
    if (token === "--body") {
      this.setBody(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--footer") {
      this.setFooter(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--branch" || token === "-b") {
      this.setBranch(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--file" || token === "-f") {
      this.addFile(scanner.readRequiredValue(token));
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
      this.positionalTokens.push(token);
      return;
    }
    throw new Error(`Unknown option for 'xim commit': ${token}`);
  }

  protected override finalize(): void {
    const parsedHeader = gitCommitService.parseHumanCommitInput(
      this.positionalTokens,
      this.explicitType,
      this.scope,
      this.explicitSubject,
      this.isBreaking,
    );
    this.setType(parsedHeader.type);
    this.setScope(parsedHeader.scope);
    this.setSubject(parsedHeader.subject);
    this.setIsBreaking(parsedHeader.isBreaking);
  }
}
