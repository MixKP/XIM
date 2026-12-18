import { CliArgScanner } from "../shared/cli-arg-scanner.js";

export type ArchMode = "open" | "show" | "import";

const MIN_PORT = 0;
const MAX_PORT = 65535;

export class ArchOptions {
  #mode: ArchMode = "open";
  #filePath: string | undefined;
  #cwd: string | undefined;
  #port: number | undefined;
  #shouldOpenBrowser = true;
  #shouldForceImport = false;

  public constructor(args: readonly string[]) {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore) {
      this.#applyToken(scanner.nextToken(), scanner);
    }
  }

  public static fromArgs(args: readonly string[]): ArchOptions {
    return new ArchOptions(args);
  }

  public get mode(): ArchMode {
    return this.#mode;
  }

  public get filePath(): string | undefined {
    return this.#filePath;
  }

  public get cwd(): string | undefined {
    return this.#cwd;
  }

  public get port(): number | undefined {
    return this.#port;
  }

  public get shouldOpenBrowser(): boolean {
    return this.#shouldOpenBrowser;
  }

  public get shouldForceImport(): boolean {
    return this.#shouldForceImport;
  }

  #applyToken(token: string, scanner: CliArgScanner): void {
    if (token === "show" || token === "--show" || token === "--summary") {
      this.#mode = "show";
      return;
    }
    if (token === "import" || token === "--import" || token === "--scan") {
      this.#shouldForceImport = true;
      if (token === "import") {
        this.#mode = "import";
      }
      return;
    }
    if (token === "open") {
      this.#mode = "open";
      return;
    }
    if (token === "--no-open") {
      this.#shouldOpenBrowser = false;
      return;
    }
    if (token === "--file" || token === "-f") {
      this.#filePath = scanner.readRequiredValue(token);
      return;
    }
    if (token === "--cwd") {
      this.#cwd = scanner.readRequiredValue("--cwd");
      return;
    }
    if (token === "--port" || token === "-p") {
      this.#port = scanner.readIntInRange(token, MIN_PORT, MAX_PORT);
      return;
    }
    throw new Error(`Unknown option for 'xim arch': ${token}`);
  }
}
