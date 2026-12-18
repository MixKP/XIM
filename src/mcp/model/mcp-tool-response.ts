import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import type { KnowledgeRepository } from "../../domain/repository/knowledge-repository.js";

export interface XimMcpServerOptions {
  readonly repository?: KnowledgeRepository;
}

export type McpTextResponse = {
  content: Array<{
    type: "text";
    text: string;
  }>;
  isError?: boolean;
};

export const READ_ONLY_TOOL_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const GIT_MUTATION_TOOL_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

export const SCAFFOLD_TOOL_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};
