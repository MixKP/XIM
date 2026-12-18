import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  register(server: McpServer): void;
}
