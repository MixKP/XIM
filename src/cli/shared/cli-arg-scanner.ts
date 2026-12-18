export class CliArgScanner {
  readonly #args: readonly string[];
  #cursor = 0;

  public constructor(args: readonly string[]) {
    this.#args = args;
  }

  public get hasMore(): boolean {
    return this.#cursor < this.#args.length;
  }

  public nextToken(): string {
    const token = this.#args[this.#cursor];
    if (token === undefined) {
      throw new Error("Unexpected end of CLI arguments.");
    }
    this.#cursor += 1;
    return token;
  }

  public readRequiredValue(flagName: string): string {
    const nextValue = this.#args[this.#cursor];
    if (nextValue === undefined || nextValue.trim().length === 0 || nextValue.startsWith("--")) {
      throw new Error(`${flagName} requires a value.`);
    }
    this.#cursor += 1;
    return nextValue;
  }

  public readIntInRange(
    flagName: string,
    min: number,
    max: number,
    customErrorMessage?: string,
  ): number {
    const rawValue = this.readRequiredValue(flagName);
    const parsedValue = Number.parseInt(rawValue, 10);
    if (!Number.isInteger(parsedValue) || parsedValue < min || parsedValue > max) {
      throw new Error(
        customErrorMessage ?? `${flagName} must be an integer between ${min} and ${max}.`,
      );
    }
    return parsedValue;
  }
}
