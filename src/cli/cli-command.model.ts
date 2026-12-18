export type CliCommandGroup = "setup" | "guides" | "workflow" | "server";

export interface CliOptionHelp {
  readonly flags: string;
  readonly description: string;
}

export interface CliCommand {
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly group?: CliCommandGroup;
  readonly summary?: string;
  readonly description: string;
  readonly usage: string;
  readonly options?: readonly CliOptionHelp[];
  readonly examples?: readonly string[];
  execute(args: readonly string[]): Promise<number>;
}
