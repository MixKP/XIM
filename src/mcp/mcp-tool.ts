import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export type McpTextResponse = {
  content: Array<{
    type: "text";
    text: string;
  }>;
  isError?: boolean;
};

export interface McpTool {
  readonly name: string;
  readonly description: string;
  register(server: McpServer): void;
}
