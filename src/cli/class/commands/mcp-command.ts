import { diagnosticErrorService } from "../../../domain/class/foundation/diagnostic-error-service.js";
import type { McpServerStarter } from "../../../domain/model/setup-config.js";
import type { CliCommand } from "../../interface/cli-command.js";
import { McpOptions } from "../options/mcp-options.js";

export class McpCommand implements CliCommand {
  public readonly name = "mcp";
  public readonly group = "server" as const;
  public readonly summary = "mcp [--config <path>]";
  public readonly description = "Run the xim Stdio MCP server for AI clients";
  public readonly usage = "mcp [--config <path>]";
  public readonly options = [
    { flags: "--config <path>", description: "Use a custom xim.config.json file" },
  ] as const;
  public readonly examples = ["xim mcp"] as const;

  private readonly startMcpServer: McpServerStarter;

  public constructor(startMcpServer: McpServerStarter) {
    this.startMcpServer = startMcpServer;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let options: McpOptions;
    try {
      options = McpOptions.fromArgs(args);
    } catch (error: unknown) {
      const formatted = diagnosticErrorService.formatCaughtError("xim mcp options", error);
      process.stderr.write(`${formatted}\n`);
      return 1;
    }

    await this.startMcpServer(options.getConfigPath());
    return 0;
  }
}
