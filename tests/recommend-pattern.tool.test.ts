import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ManifestProjectStackDetector } from "../src/adapters/manifest-project-stack.detector.js";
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
    assert.match(getText, /<!-- playbook: naming-conventions \(naming\) -->/);
    assert.match(getText, /<!-- playbook: clean-code-architecture \(architecture\) -->/);
    assert.equal(getText.includes("problemSignals:"), false);
    assert.equal(getText.includes("isCore:"), false);

    const rawResponse = await getTool.execute({
      slug: "clean-code-architecture",
      includeFrontmatter: true,
    });
    assert.match(rawResponse.content[0]?.text ?? "", /problemSignals:/);
  });

  void it("auto-detects project stack from cwd and filters out foreign language/framework idioms", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-recommend-vue-"));
    try {
      await writeFile(path.join(tempWorkspace, "tsconfig.json"), "{}\n", "utf8");
      await writeFile(
        path.join(tempWorkspace, "package.json"),
        JSON.stringify({ dependencies: { vue: "^3.5.0", pinia: "^2.2.0" } }),
        "utf8",
      );

      const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
      const detector = new ManifestProjectStackDetector();
      const tool = new RecommendPatternTool(repository, detector);

      const response = await tool.execute({
        cwd: tempWorkspace,
        taskOrSmell: "optional field bag null pointer watch mutating ref state",
      });
      const text = response.content[0]?.text ?? "";

      assert.match(
        text,
        /Detected stack: languages=\[typescript-best-practices\] frameworks=\[vue-best-practices\]/,
      );
      assert.equal(text.includes("[Java Idiom]"), false);
      assert.equal(text.includes("[Rust Idiom]"), false);
      assert.equal(text.includes("[Angular Idiom]"), false);
      assert.match(text, /"typescript-best-practices"/);
      assert.match(text, /"vue-best-practices"/);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("returns an error message with available slugs when requested playbook does not exist", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const getTool = new GetKnowledgeTool(repository);

    const response = await getTool.execute({ slug: "non-existent-guide" });
    assert.equal(response.isError, true);
    assert.match(response.content[0]?.text ?? "", /Available slugs:/);
  });

  void it("recommends TDD red-green-refactor and technical debt prevention rules for feature and legacy tasks", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const tddResponse = await tool.execute({
      taskOrSmell: "implement new feature with tdd test first red green refactor",
    });
    const tddText = tddResponse.content[0]?.text ?? "";
    assert.equal(tddResponse.isError, undefined);
    assert.match(tddText, /Red-Green-Refactor TDD Cycle/);
    assert.match(tddText, /tdd-and-testing/);

    const debtResponse = await tool.execute({
      taskOrSmell: "prevent technical debt quick hack broken window legacy refactor",
    });
    const debtText = debtResponse.content[0]?.text ?? "";
    assert.equal(debtResponse.isError, undefined);
    assert.match(debtText, /technical-debt-management/);
  });

  void it("returns YAGNI guidance instead of alphabetical fallback when no pattern matches", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const response = await tool.execute({
      taskOrSmell: "quantum banana smoothie recipe",
    });
    const text = response.content[0]?.text ?? "";

    assert.equal(response.isError, undefined);
    assert.match(text, /No specialized pattern matched/);
    assert.equal(text.includes("Abstract Factory"), false);
    assert.match(text, /"anti-slop-guardrails"/);
  });
});
