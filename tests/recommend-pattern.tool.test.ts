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

    const parseResponse = await tool.execute({
      taskOrSmell:
        "repeated defensive null and type validation checks scattered across inner functions",
    });
    const parseText = parseResponse.content[0]?.text ?? "";
    assert.match(parseText, /## Parse, Don't Validate \[Programming Principle\] \(matched:/);
    assert.match(parseText, /`oop-and-functional-principles`/);

    const adpResponse = await tool.execute({
      taskOrSmell: "circular import dependency cycle between packages or modules",
    });
    const adpText = adpResponse.content[0]?.text ?? "";
    assert.match(
      adpText,
      /## Acyclic Dependencies Principle \(ADP\) \[Component Principle\] \(matched:/,
    );
    assert.match(adpText, /`component-and-system-principles`/);

    const tsResponse = await tool.execute({
      taskOrSmell: "typescript optional field bag boolean flag state soup",
    });
    const tsText = tsResponse.content[0]?.text ?? "";
    assert.match(tsText, /## Discriminated Unions & Exhaustive never Check \[TypeScript Idiom\]/);
    assert.match(tsText, /`typescript-best-practices`/);

    const javaResponse = await tool.execute({
      taskOrSmell: "mutable java pojo boilerplate getters setters closed domain hierarchy",
    });
    const javaText = javaResponse.content[0]?.text ?? "";
    assert.match(
      javaText,
      /## Data-Oriented Java \(Records \+ Sealed Interfaces \+ Exhaustive Switch\) \[Java Idiom\]/,
    );
    assert.match(javaText, /`java-best-practices`/);

    const goResponse = await tool.execute({
      taskOrSmell: "giant producer interface in go java style IUserService",
    });
    const goText = goResponse.content[0]?.text ?? "";
    assert.match(goText, /## Consumer-Defined Small Interfaces \[Go Idiom\]/);
    assert.match(goText, /`go-best-practices`/);

    const vueResponse = await tool.execute({
      taskOrSmell: "destructuring pinia store breaking reactivity vue watch mutating ref",
    });
    const vueText = vueResponse.content[0]?.text ?? "";
    assert.match(vueText, /\[Vue Idiom\]/);
    assert.match(vueText, /`vue-best-practices`/);

    const angularResponse = await tool.execute({
      taskOrSmell: "legacy angular ngModule boilerplate ngIf ngFor manual subscribe memory leak",
    });
    const angularText = angularResponse.content[0]?.text ?? "";
    assert.match(angularText, /\[Angular Idiom\]/);
    assert.match(angularText, /`angular-best-practices`/);

    const springResponse = await tool.execute({
      taskOrSmell:
        "returning jpa entity directly from spring RestController Autowired field injection",
    });
    const springText = springResponse.content[0]?.text ?? "";
    assert.match(springText, /\[Spring Boot Idiom\]/);
    assert.match(springText, /`spring-boot-best-practices`/);

    const fastApiResponse = await tool.execute({
      taskOrSmell:
        "blocking requests.get sync db call inside fastapi async def freezing event loop",
    });
    const fastApiText = fastApiResponse.content[0]?.text ?? "";
    assert.match(fastApiText, /\[FastAPI Idiom\]/);
    assert.match(fastApiText, /`fastapi-best-practices`/);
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
