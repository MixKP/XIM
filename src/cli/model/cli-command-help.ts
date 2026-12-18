export type CliCommandGroup = "setup" | "guides" | "workflow" | "server";

export interface CliOptionHelp {
  readonly flags: string;
  readonly description: string;
}
