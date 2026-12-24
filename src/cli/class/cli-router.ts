import { commandSuggestionService } from "../../domain/class/foundation/command-suggestion-service.js";
import { XIM_VERSION } from "../../domain/model/version.js";
import type { CliCommand } from "../interface/cli-command.js";
import type { CliCommandGroup } from "../model/cli-command-help.js";

export interface CliOutputWriter {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

const DEFAULT_WRITER: CliOutputWriter = {
  stdout: (text: string): void => {
    process.stdout.write(text);
  },
  stderr: (text: string): void => {
    process.stderr.write(text);
  },
};

const GROUP_SECTIONS: ReadonlyArray<{
  readonly group: CliCommandGroup;
  readonly title: string;
}> = [
  { group: "setup", title: "Quick Start & Projects" },
  { group: "guides", title: "Guides & Architecture" },
  { group: "workflow", title: "Code Check & Git Flow" },
  { group: "server", title: "AI Integration" },
];

export class CliRouter {
  private readonly orderedCommands: readonly CliCommand[];
  private readonly commandLookup: ReadonlyMap<string, CliCommand>;
  private readonly allLookupKeys: readonly string[];
  private readonly writer: CliOutputWriter;

  public constructor(commands: readonly CliCommand[], writer: CliOutputWriter = DEFAULT_WRITER) {
    this.orderedCommands = commands;
    this.writer = writer;

    const lookup = new Map<string, CliCommand>();
    const keys: string[] = [];

    for (const command of commands) {
      const namesToRegister = [command.name, ...(command.aliases ?? [])];
      for (const key of namesToRegister) {
        if (lookup.has(key)) {
          throw new Error(`Duplicate CLI command or alias '${key}'.`);
        }
        lookup.set(key, command);
        keys.push(key);
      }
    }

    this.commandLookup = lookup;
    this.allLookupKeys = keys;
  }

  public async dispatch(argv: readonly string[]): Promise<number> {
    const [subcommand, ...restArgs] = argv;

    if (subcommand === undefined || subcommand === "--help" || subcommand === "-h") {
      this.printOverviewHelp();
      return 0;
    }

    if (subcommand === "--version" || subcommand === "-v" || subcommand === "version") {
      this.writer.stdout(`xim v${XIM_VERSION}\n`);
      return 0;
    }

    if (subcommand === "help") {
      const targetName = restArgs[0];
      if (targetName === undefined || targetName === "--help" || targetName === "-h") {
        this.printOverviewHelp();
        return 0;
      }
      const targetCommand = this.commandLookup.get(targetName);
      if (targetCommand === undefined) {
        this.printUnknownCommand(targetName);
        return 1;
      }
      this.printCommandHelp(targetCommand);
      return 0;
    }

    const matchedCommand = this.commandLookup.get(subcommand);
    if (matchedCommand === undefined) {
      this.printUnknownCommand(subcommand);
      return 1;
    }

    if (this.hasHelpFlag(restArgs)) {
      this.printCommandHelp(matchedCommand);
      return 0;
    }

    return matchedCommand.execute(restArgs);
  }

  private hasHelpFlag(args: readonly string[]): boolean {
    for (const token of args) {
      if (token === "--") {
        return false;
      }
      if (token === "--help" || token === "-h") {
        return true;
      }
    }
    return false;
  }

  private printUnknownCommand(rawCommand: string): void {
    const suggestion = commandSuggestionService.suggestClosestCommand(rawCommand, [
      ...this.allLookupKeys,
      "help",
      "version",
    ]);
    const hint =
      suggestion !== null
        ? `Did you mean 'xim ${suggestion}'?`
        : "Run 'xim help' to see available commands.";
    this.writer.stderr(`Unknown command: '${rawCommand}'. ${hint}\n`);
  }

  private printOverviewHelp(): void {
    const lines = [
      `xim v${XIM_VERSION} — Software engineering CLI & MCP tools for humans and AI`,
      "",
      "Usage: xim <command> [options]",
      "",
    ];

    const printedNames = new Set<string>();

    for (const section of GROUP_SECTIONS) {
      const sectionCommands = this.orderedCommands.filter(
        (command) => command.group === section.group,
      );
      if (sectionCommands.length === 0) {
        continue;
      }
      lines.push(`${section.title}:`);
      for (const command of sectionCommands) {
        printedNames.add(command.name);
        lines.push(this.formatOverviewRow(command));
      }
      lines.push("");
    }

    const ungrouped = this.orderedCommands.filter((command) => !printedNames.has(command.name));
    if (ungrouped.length > 0) {
      lines.push("Commands:");
      for (const command of ungrouped) {
        lines.push(this.formatOverviewRow(command));
      }
      lines.push("");
    }

    lines.push(
      "Quick Examples:",
      "  xim setup cursor --portable            Connect xim to Cursor with portable config",
      "  xim create my-app react                Create a new React + TypeScript project",
      '  xim ask "multiple payment providers"   Get architecture & GoF pattern advice',
      "  xim check                              Scan changed files for anti-slop & secrets",
      '  xim save "add login" -b feat/login     Create a clean Conventional Commit',
      "",
      "Run 'xim help <command>' (or 'xim <command> --help') for options and examples.",
    );

    this.writer.stdout(`${lines.join("\n")}\n`);
  }

  private formatOverviewRow(command: CliCommand): string {
    const label = command.summary ?? command.name;
    const aliasText =
      command.aliases !== undefined && command.aliases.length > 0
        ? ` (aliases: ${command.aliases.join(", ")})`
        : "";
    return `  ${label.padEnd(32)} ${command.description}${aliasText}`;
  }

  private printCommandHelp(command: CliCommand): void {
    const lines = [
      `xim ${command.name} — ${command.description}`,
      "",
      `Usage:`,
      `  xim ${command.usage}`,
    ];

    if (command.aliases !== undefined && command.aliases.length > 0) {
      lines.push("", `Aliases:`, `  ${command.aliases.join(", ")}`);
    }

    if (command.options !== undefined && command.options.length > 0) {
      lines.push("", "Options:");
      for (const option of command.options) {
        lines.push(`  ${option.flags.padEnd(28)} ${option.description}`);
      }
    }

    if (command.examples !== undefined && command.examples.length > 0) {
      lines.push("", "Examples:");
      for (const example of command.examples) {
        lines.push(`  ${example}`);
      }
    }

    this.writer.stdout(`${lines.join("\n")}\n`);
  }
}
