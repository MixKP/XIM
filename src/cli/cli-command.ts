export interface CliCommand {
  readonly name: string;
  readonly description: string;
  readonly usage: string;
  execute(args: readonly string[]): Promise<number>;
}
