import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { XimConfig } from "../../domain/model/setup-config.js";
import { XIM_VERSION } from "../../domain/model/version.js";
import type { McpTool } from "../interface/mcp-tool.js";
import type { XimMcpServerOptions } from "../model/mcp-tool-response.js";
import { ximMcpPromptsService } from "./xim-mcp-prompts-service.js";
import { ximMcpResourcesService } from "./xim-mcp-resources-service.js";

const createXimMcpServer = (
  config: XimConfig,
  tools: readonly McpTool[],
  options: XimMcpServerOptions = {},
): McpServer => {
  const server = new McpServer({
    name: config.serverName,
    version: XIM_VERSION,
  });

  for (const tool of tools) {
    tool.register(server);
  }

  ximMcpPromptsService.registerXimPrompts(server);
  if (options.repository !== undefined) {
    ximMcpResourcesService.registerXimResources(server, options.repository);
  }

  return server;
};

const startStdioMcpServer = async (server: McpServer): Promise<void> => {
  const transport = new StdioServerTransport();
  await server.connect(transport);
};

class XimMcpServerService {
  public createXimMcpServer(
    config: XimConfig,
    tools: readonly McpTool[],
    options: XimMcpServerOptions = {},
  ): McpServer {
    return createXimMcpServer(config, tools, options);
  }

  public startStdioMcpServer(server: McpServer): Promise<void> {
    return startStdioMcpServer(server);
  }
}

export const ximMcpServerService = new XimMcpServerService();
