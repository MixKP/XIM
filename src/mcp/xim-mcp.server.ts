import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { KnowledgeRepository } from "../domain/knowledge/knowledge.js";
import type { XimConfig } from "../domain/setup/config.js";
import { XIM_VERSION } from "../domain/version.js";
import type { McpTool } from "./mcp-tool.js";
import { registerXimPrompts } from "./xim-mcp.prompts.js";
import { registerXimResources } from "./xim-mcp.resources.js";

export interface XimMcpServerOptions {
  readonly repository?: KnowledgeRepository;
}

export const createXimMcpServer = (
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

  registerXimPrompts(server);
  if (options.repository !== undefined) {
    registerXimResources(server, options.repository);
  }

  return server;
};

export const startStdioMcpServer = async (server: McpServer): Promise<void> => {
  const transport = new StdioServerTransport();
  await server.connect(transport);
};
