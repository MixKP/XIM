import { CliArgScanner } from "../shared/cli-arg-scanner.service.js";

export abstract class BaseCliOptions {
  protected parseArgs(args: readonly string[]): void {
    const scanner = new CliArgScanner(args);
    while (scanner.hasMore()) {
      this.applyToken(scanner.nextToken(), scanner);
    }
    this.finalize();
  }

  protected finalize(): void {}

  protected abstract applyToken(token: string, scanner: CliArgScanner): void;
}
