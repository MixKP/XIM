import type { CliCommandGroup, CliOptionHelp } from "../model/cli-command-help.js";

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
