import { GitCliGateway } from "../../adapters/git-cli.gateway.js";
import { JsonConfigLoader } from "../../adapters/json-config.loader.js";
import { MarkdownKnowledgeRepository } from "../../adapters/markdown-knowledge.repository.js";
import { CreateCommitTool } from "../../mcp/tools/create-commit.tool.js";
import { GetKnowledgeTool } from "../../mcp/tools/get-knowledge.tool.js";
import { ListKnowledgeTool } from "../../mcp/tools/list-knowledge.tool.js";
import { RecommendPatternTool } from "../../mcp/tools/recommend-pattern.tool.js";
import { createXimMcpServer, startStdioMcpServer } from "../../mcp/xim-mcp.server.js";
import type { CliCommand } from "../cli-command.js";

export class McpCommand implements CliCommand {
  public readonly name = "mcp";
  public readonly description = "Run the xim Stdio MCP server";
  public readonly usage = "mcp [--config <path>]";

  private readonly configLoader: JsonConfigLoader;

  public constructor(configLoader: JsonConfigLoader) {
    this.configLoader = configLoader;
  }

  public async execute(args: readonly string[]): Promise<number> {
    let configPath: string | undefined;
    for (let index = 0; index < args.length; index += 1) {
      if (args[index] === "--config") {
        configPath = args[index + 1];
        index += 1;
      }
    }

    const { config } = await this.configLoader.load(configPath);
    const repository = new MarkdownKnowledgeRepository(config.knowledgeDirs);
    const gitGateway = new GitCliGateway(config.gitWorkflow);
    const tools = [
      new ListKnowledgeTool(repository),
      new GetKnowledgeTool(repository),
      new RecommendPatternTool(repository),
      new CreateCommitTool(gitGateway),
    ];

    const server = createXimMcpServer(config, tools);
    await startStdioMcpServer(server);
    return 0;
  }
}
