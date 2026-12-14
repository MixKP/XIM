import type { CliCommand } from "./cli-command.js";

export class CliRouter {
  private readonly commands: ReadonlyMap<string, CliCommand>;

  public constructor(commands: readonly CliCommand[]) {
    this.commands = new Map(commands.map((command) => [command.name, command]));
  }

  public async dispatch(argv: readonly string[]): Promise<number> {
    const [subcommand, ...restArgs] = argv;

    if (
      subcommand === undefined ||
      subcommand === "help" ||
      subcommand === "--help" ||
      subcommand === "-h"
    ) {
      this.printHelp();
      return 0;
    }

    const matchedCommand = this.commands.get(subcommand);
    if (matchedCommand === undefined) {
      process.stderr.write(`Unknown command: '${subcommand}'\n\n`);
      this.printHelp();
      return 1;
    }

    return matchedCommand.execute(restArgs);
  }

  private printHelp(): void {
    const lines = [
      "xim — Configurable anti-slop engineering skills & MCP tools",
      "",
      "Usage: xim <command> [options]",
      "",
      "Commands:",
    ];

    for (const command of this.commands.values()) {
      lines.push(`  ${command.usage.padEnd(42)} ${command.description}`);
    }

    lines.push("", "Run 'xim doctor' to verify your configuration and playbooks.");
    process.stdout.write(`${lines.join("\n")}\n`);
  }
}
