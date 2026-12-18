const INTEGER_LITERAL_PATTERN = /^-?\d+$/;

export class CliArgScanner {
  private readonly args: readonly string[];
  private cursor = 0;

  public constructor(args: readonly string[]) {
    this.args = args;
  }

  public hasMore(): boolean {
    return this.cursor < this.args.length;
  }

  public getCursor(): number {
    return this.cursor;
  }

  public nextToken(): string {
    const token = this.args[this.cursor];
    if (token === undefined) {
      throw new Error("Unexpected end of CLI arguments.");
    }
    this.cursor += 1;
    return token;
  }

  public readRequiredValue(flagName: string): string {
    const nextValue = this.args[this.cursor];
    if (nextValue === undefined || nextValue.trim().length === 0 || nextValue.startsWith("--")) {
      throw new Error(`${flagName} requires a value.`);
    }
    this.cursor += 1;
    return nextValue;
  }

  public readParsedInteger(flagName: string): number {
    const rawValue = this.readRequiredValue(flagName);
    return INTEGER_LITERAL_PATTERN.test(rawValue.trim())
      ? Number.parseInt(rawValue, 10)
      : Number.NaN;
  }

  public readIntInRange(
    flagName: string,
    min: number,
    max: number,
    customErrorMessage?: string,
  ): number {
    const parsedValue = this.readParsedInteger(flagName);
    if (!Number.isInteger(parsedValue) || parsedValue < min || parsedValue > max) {
      throw new Error(
        customErrorMessage ?? `${flagName} must be an integer between ${min} and ${max}.`,
      );
    }
    return parsedValue;
  }
}
