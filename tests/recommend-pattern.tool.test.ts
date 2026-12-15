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
  void it("recommends canonical GoF patterns with classification badges and source playbooks", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const strategyResponse = await tool.execute({
      taskOrSmell: "multiple target installers without growing if else switch statement",
    });
    const strategyText = strategyResponse.content[0]?.text ?? "";
    assert.match(strategyText, /## Strategy \[GoF Behavioral\] \(matched:/);
    assert.match(strategyText, /`behavioral-patterns`/);
    assert.match(strategyText, /YAGNI Stop-Rule/);

    const adapterResponse = await tool.execute({
      taskOrSmell: "incompatible third-party sdk interface translation",
    });
    const adapterText = adapterResponse.content[0]?.text ?? "";
    assert.match(adapterText, /## Adapter \[GoF Structural\] \(matched:/);
    assert.match(adapterText, /`structural-patterns`/);

    const builderResponse = await tool.execute({
      taskOrSmell: "telescoping constructor with many optional parameters",
    });
    const builderText = builderResponse.content[0]?.text ?? "";
    assert.match(builderText, /## Builder \[GoF Creational\] \(matched:/);
    assert.match(builderText, /`creational-patterns`/);

    const stateResponse = await tool.execute({
      taskOrSmell: "repeated if else on status field finite state machine transitions",
    });
    const stateText = stateResponse.content[0]?.text ?? "";
    assert.match(stateText, /## State \[GoF Behavioral\] \(matched:/);

    const archResponse = await tool.execute({
      taskOrSmell:
        "project structure hard to read jumping across many technical folders multi-domain application",
    });
    const archText = archResponse.content[0]?.text ?? "";
    assert.match(
      archText,
      /## Modular Monolith \(Package by Feature\) \[Architectural Style\] \(matched:/,
    );
    assert.match(archText, /`architectural-styles`/);
  });

  void it("lists and fetches multiple playbooks in a single call", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const listTool = new ListKnowledgeTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const listResponse = await listTool.execute({ onlyCore: true });
    const listText = listResponse.content[0]?.text ?? "";
    assert.match(listText, /anti-slop-guardrails/);
    assert.match(listText, /design-pattern-selector/);
    assert.match(listText, /git-workflow/);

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
