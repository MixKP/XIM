import type { KnowledgeRepository } from "../../domain/repository/knowledge-repository.js";

export interface XimMcpServerOptions {
  readonly repository?: KnowledgeRepository;
}

export interface McpToolBehaviorAnnotations {
  readonly readOnlyHint: boolean;
  readonly destructiveHint: boolean;
  readonly idempotentHint: boolean;
  readonly openWorldHint: boolean;
}

export type McpTextResponse = {
  content: Array<{
    type: "text";
    text: string;
  }>;
  isError?: boolean;
};
