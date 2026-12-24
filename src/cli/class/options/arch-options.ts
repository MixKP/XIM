import type { CliArgScanner } from "../cli-arg-scanner.js";
import { BaseCliOptions } from "./base-cli-options.js";

export type ArchMode = "open" | "show" | "import" | "mermaid";

const MIN_PORT = 0;
const MAX_PORT = 65535;

export class ArchOptions extends BaseCliOptions {
  private mode: ArchMode = "open";
  private filePath: string | undefined;
  private cwd: string | undefined;
  private port: number | undefined;
  private shouldOpenBrowser = true;
  private shouldForceImport = false;
  private shouldExportMermaid = false;
  private markdownPath: string | undefined;

  public constructor(args: readonly string[] = []) {
    super();
    this.parseArgs(args);
  }

  public static fromArgs(args: readonly string[]): ArchOptions {
    return new ArchOptions(args);
  }

  public getMode(): ArchMode {
    return this.mode;
  }

  public setMode(mode: ArchMode): void {
    this.mode = mode;
  }

  public getFilePath(): string | undefined {
    return this.filePath;
  }

  public setFilePath(filePath: string | undefined): void {
    this.filePath = filePath;
  }

  public getCwd(): string | undefined {
    return this.cwd;
  }

  public setCwd(cwd: string | undefined): void {
    this.cwd = cwd;
  }

  public getPort(): number | undefined {
    return this.port;
  }

  public setPort(port: number | undefined, flagName = "--port"): void {
    if (port !== undefined && (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT)) {
      throw new Error(`${flagName} must be an integer between ${MIN_PORT} and ${MAX_PORT}.`);
    }
    this.port = port;
  }

  public getShouldOpenBrowser(): boolean {
    return this.shouldOpenBrowser;
  }

  public setShouldOpenBrowser(shouldOpenBrowser: boolean): void {
    this.shouldOpenBrowser = shouldOpenBrowser;
  }

  public getShouldForceImport(): boolean {
    return this.shouldForceImport;
  }

  public setShouldForceImport(shouldForceImport: boolean): void {
    this.shouldForceImport = shouldForceImport;
  }

  public getShouldExportMermaid(): boolean {
    return this.shouldExportMermaid;
  }

  public setShouldExportMermaid(shouldExportMermaid: boolean): void {
    this.shouldExportMermaid = shouldExportMermaid;
  }

  public getMarkdownPath(): string | undefined {
    return this.markdownPath;
  }

  public setMarkdownPath(markdownPath: string | undefined): void {
    this.markdownPath = markdownPath;
  }

  protected override applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "show" || token === "--show" || token === "--summary") {
      this.setMode("show");
      return;
    }
    if (token === "mermaid" || token === "--mermaid") {
      this.setShouldExportMermaid(true);
      if (token === "mermaid") {
        this.setMode("mermaid");
      }
      return;
    }
    if (token === "--markdown") {
      this.setMarkdownPath(scanner.readRequiredValue("--markdown"));
      this.setShouldExportMermaid(true);
      return;
    }
    if (token === "import" || token === "--import" || token === "--scan") {
      this.setShouldForceImport(true);
      if (token === "import") {
        this.setMode("import");
      }
      return;
    }
    if (token === "open") {
      this.setMode("open");
      return;
    }
    if (token === "--no-open") {
      this.setShouldOpenBrowser(false);
      return;
    }
    if (token === "--file" || token === "-f") {
      this.setFilePath(scanner.readRequiredValue(token));
      return;
    }
    if (token === "--cwd") {
      this.setCwd(scanner.readRequiredValue("--cwd"));
      return;
    }
    if (token === "--port" || token === "-p") {
      this.setPort(scanner.readParsedInteger(token), token);
      return;
    }
    throw new Error(`Unknown option for 'xim arch': ${token}`);
  }
}
