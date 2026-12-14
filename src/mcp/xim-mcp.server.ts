import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { XimConfig } from "../domain/config.js";
import type { McpTool } from "./mcp-tool.js";

export function createXimMcpServer(config: XimConfig, tools: readonly McpTool[]): McpServer {
  const server = new McpServer({
    name: config.serverName,
    version: "0.1.0",
  });

  for (const tool of tools) {
    tool.register(server);
  }

  return server;
}

export async function startStdioMcpServer(server: McpServer): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
