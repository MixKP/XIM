import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { MarkdownKnowledgeRepository } from "../src/adapters/markdown-knowledge.repository.js";
import { GetKnowledgeTool } from "../src/mcp/tools/get-knowledge.tool.js";
import { ListKnowledgeTool } from "../src/mcp/tools/list-knowledge.tool.js";
import { RecommendPatternTool } from "../src/mcp/tools/recommend-pattern.tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const BUILT_IN_KNOWLEDGE_DIR = path.join(PACKAGE_ROOT, "knowledge");

void describe("xim MCP tools", () => {
  void it("recommends Strategy and Registry for multiple target installers without if-else", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const response = await tool.execute({
      taskOrSmell: "multiple target installers without growing if else switch statement",
    });

    const text = response.content[0]?.text ?? "";
    assert.match(text, /## Strategy \(matched:/);
    assert.match(text, /YAGNI Stop-Rule/);
    assert.match(text, /Anti-Slop Reminders/);
  });

  void it("lists and fetches multiple playbooks in a single call", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const listTool = new ListKnowledgeTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const listResponse = await listTool.execute({ onlyCore: true });
    const listText = listResponse.content[0]?.text ?? "";
    assert.match(listText, /anti-slop-guardrails/);
    assert.match(listText, /design-pattern-selector/);

    const getResponse = await getTool.execute({
      slugs: ["naming-conventions", "clean-code-architecture"],
    });
    const getText = getResponse.content[0]?.text ?? "";
    assert.equal(getResponse.isError, undefined);
    assert.match(getText, /<!-- playbook: naming-conventions -->/);
    assert.match(getText, /<!-- playbook: clean-code-architecture -->/);
  });

  void it("returns an error message with available slugs when requested playbook does not exist", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const getTool = new GetKnowledgeTool(repository);

    const response = await getTool.execute({ slug: "non-existent-guide" });
    assert.equal(response.isError, true);
    assert.match(response.content[0]?.text ?? "", /Available slugs:/);
  });
});
