import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { markdownSectionService } from "../src/domain/class/knowledge/markdown-section-service.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";
import { ListKnowledgeTool } from "../src/mcp/class/tools/list-knowledge-tool.js";
import { RecommendPatternTool } from "../src/mcp/class/tools/recommend-pattern-tool.js";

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

    const tsJsonResponse = await tool.execute({
      taskOrSmell: "typing json payload with any recursive JsonValue JsonObject",
    });
    const tsJsonText = tsJsonResponse.content[0]?.text ?? "";
    assert.match(
      tsJsonText,
      /## Recursive JsonValue Types & Safe JSON Serialization Boundaries \[TypeScript Idiom\]/,
    );
    assert.match(tsJsonText, /`typescript-best-practices`/);

    const tsNumberResponse = await tool.execute({
      taskOrSmell: "Number empty string returning 0 parseInt trailing garbage Number.isSafeInteger",
    });
    assert.match(
      tsNumberResponse.content[0]?.text ?? "",
      /## Integer Validation & Strict String-to-Number Conversion \[TypeScript Idiom\]/,
    );

    const tsLoopResponse = await tool.execute({
      taskOrSmell: "Array forEach async callback dropping promises asserts value is non nullable",
    });
    assert.match(
      tsLoopResponse.content[0]?.text ?? "",
      /## Control-Flow Loops \(for\.\.\.of Over \.forEach\) & Assertion Functions \(asserts\) \[TypeScript Idiom\]/,
    );

    const tsMapResponse = await tool.execute({
      taskOrSmell: "choosing Map vs Record for dynamic key value pairs exactOptionalPropertyTypes",
    });
    assert.match(
      tsMapResponse.content[0]?.text ?? "",
      /## Key-Value Pair Selection \(Map<K, V> vs Record<K, V>\) & Exact Optional Properties \[TypeScript Idiom\]/,
    );

    const uiHierarchyResponse = await tool.execute({
      taskOrSmell:
        "flat cluttered ui screen competing focal points arbitrary font sizes typographic hierarchy",
    });
    const uiHierarchyText = uiHierarchyResponse.content[0]?.text ?? "";
    assert.match(
      uiHierarchyText,
      /## Visual Hierarchy, Modular Type Ramp & Single Focal Point \[UI & Design System Principle\]/,
    );
    assert.match(uiHierarchyText, /`ui-design-principles`/);

    const uiGridResponse = await tool.execute({
      taskOrSmell: "gestalt proximity inner card padding larger than outer gap 8px spacing grid",
    });
    assert.match(
      uiGridResponse.content[0]?.text ?? "",
      /## 4px\/8px Spatial Grid, Auto-Layout Alignment & Gestalt Proximity \[UI & Design System Principle\]/,
    );

    const uiStatesResponse = await tool.execute({
      taskOrSmell:
        "missing empty state loading skeleton focus-visible ring error recovery state matrix",
    });
    assert.match(
      uiStatesResponse.content[0]?.text ?? "",
      /## Complete 8-State Interactive Matrix & Immediate System Feedback \[UI & Design System Principle\]/,
    );

    const uiFittsResponse = await tool.execute({
      taskOrSmell:
        "tiny 20px icon button touch target destructive delete button next to save fitts law",
    });
    assert.match(
      uiFittsResponse.content[0]?.text ?? "",
      /## Fitts's Law Touch Targets \(>= 44x44px\), Safe Destructive Zones & Affordance \[UI & Design System Principle\]/,
    );

    const higDeferenceResponse = await tool.execute({
      taskOrSmell: "heavy persistent chrome crowding out primary user content flat z-index soup",
    });
    assert.match(
      higDeferenceResponse.content[0]?.text ?? "",
      /## Content-First Deference, Aesthetic Integrity & Z-Axis Depth \(Apple HIG\) \[UI & Design System Principle\]/,
    );

    const higAgencyResponse = await tool.execute({
      taskOrSmell:
        "irreversible bulk edit no undo toast drag and drop gesture inaccessible keyboard",
    });
    assert.match(
      higAgencyResponse.content[0]?.text ?? "",
      /## User Agency, Reversible Undo\/Cancel Flows & Direct Manipulation \(Apple HIG\) \[UI & Design System Principle\]/,
    );

    const higResponsibleResponse = await tool.execute({
      taskOrSmell:
        "requesting camera notification permissions on cold page load dark pattern confirmshaming",
    });
    assert.match(
      higResponsibleResponse.content[0]?.text ?? "",
      /## Responsible UX, Contextual Permissions & Zero Dark Patterns \(Apple HIG\) \[UI & Design System Principle\]/,
    );

    const higFlexResponse = await tool.execute({
      taskOrSmell: "hardcoded margin-left padding-right breaking RTL localization prefers-contrast",
    });
    assert.match(
      higFlexResponse.content[0]?.text ?? "",
      /## Adaptive Flexibility: Dynamic Type \(rem\), Logical RTL Properties & Environmental Modes \(Apple HIG\) \[UI & Design System Principle\]/,
    );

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

  void it("supports targeted section filtering in xim_get_knowledge and single-round-trip excerpts in xim_recommend_pattern", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const getTool = new GetKnowledgeTool(repository);
    const recommendTool = new RecommendPatternTool(repository);

    const fullTs = await getTool.execute({ slug: "typescript-best-practices" });
    const filteredTs = await getTool.execute({
      slug: "typescript-best-practices",
      sections: ["Discriminated Unions"],
    });
    const fullText = fullTs.content[0]?.text ?? "";
    const filteredText = filteredTs.content[0]?.text ?? "";

    assert.equal(filteredTs.isError, undefined);
    assert.match(filteredText, /## 1\. Discriminated Unions Over Optional-Field Bags/);
    assert.equal(filteredText.includes("Branded Primitives"), false);
    assert.ok(filteredText.length < fullText.length * 0.6);

    const strategyExcerpt = await getTool.execute({
      slug: "behavioral-patterns",
      sections: ["Strategy"],
    });
    assert.equal(strategyExcerpt.isError, undefined);
    assert.match(strategyExcerpt.content[0]?.text ?? "", /\*\*Strategy:\*\*/);

    const defaultRecommend = await recommendTool.execute({
      taskOrSmell: "multiple target installers without growing if else switch statement",
    });
    assert.equal((defaultRecommend.content[0]?.text ?? "").includes("## Playbook Excerpts"), false);

    const excerptRecommend = await recommendTool.execute({
      taskOrSmell: "multiple target installers without growing if else switch statement",
      includeExcerpts: true,
    });
    const excerptText = excerptRecommend.content[0]?.text ?? "";
    assert.equal(excerptRecommend.isError, undefined);
    assert.match(excerptText, /## Playbook Excerpts/);
    assert.match(excerptText, /anti-slop-guardrails/);
    assert.match(excerptText, /\*\*Strategy:\*\*/);

    const fencedSample = [
      "# Demo Guide",
      "",
      "## Real Section",
      "```bash",
      "## Fake Heading Inside Code Block",
      "echo ok",
      "```",
      "",
      "## Second Section",
      "Body text.",
    ].join("\n");
    const extracted = markdownSectionService.extractMarkdownSections(fencedSample, [
      "Fake Heading",
    ]);
    assert.equal(extracted.matchedMarkdown, "");
    assert.deepEqual(extracted.availableHeadings, ["Real Section", "Second Section"]);
  });

  void it("recommends Phase 1 Software Engineering requirements, NFRs, SDLC model selection, acceptance criteria, and ADR rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const srsResponse = await tool.execute({
      taskOrSmell: "ambiguous requirement unclear spec missing edge cases srs validation",
    });
    const srsText = srsResponse.content[0]?.text ?? "";
    assert.match(
      srsText,
      /Ambiguity Elimination & IEEE SRS Validation \[Requirements & SDLC Practice\]/,
    );
    assert.match(srsText, /`requirements-and-sdlc`/);

    const acResponse = await tool.execute({
      taskOrSmell: "user story acceptance criteria given when then scope creep",
    });
    const acText = acResponse.content[0]?.text ?? "";
    assert.match(acText, /Testable Acceptance Criteria \(3C User Stories & Given-When-Then\)/);

    const nfrResponse = await tool.execute({
      taskOrSmell:
        "non-functional requirements nfr quality attributes scalability security reliability",
    });
    const nfrText = nfrResponse.content[0]?.text ?? "";
    assert.match(nfrText, /Non-Functional Requirements \(NFR\) & Product Quality Triad Gate/);

    const sdlcResponse = await tool.execute({
      taskOrSmell:
        "big bang implementation high technical uncertainty v-model spiral feasibility study",
    });
    const sdlcText = sdlcResponse.content[0]?.text ?? "";
    assert.match(
      sdlcText,
      /SDLC Model Selection \(Iterative Slice, V-Model Pairing & Risk-First Spiral\)/,
    );

    const adrResponse = await tool.execute({
      taskOrSmell: "record architecture decision adr technology choice trade-off",
    });
    const adrText = adrResponse.content[0]?.text ?? "";
    assert.match(adrText, /Lightweight Architecture Decision Record \(ADR\)/);
  });

  void it("recommends Phase 2 Coupling/Cohesion, FOD vs OOD, DFD balancing, UML behavioral diagrams, and UI Golden Rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const couplingResponse = await tool.execute({
      taskOrSmell: "boolean flag parameter control coupling stamp coupling global mutable state",
    });
    const couplingText = couplingResponse.content[0]?.text ?? "";
    assert.match(
      couplingText,
      /Control, Stamp & Common Coupling Elimination \[Software Design Principle\]/,
    );
    assert.match(couplingText, /`engineering-principles`/);

    const cohesionResponse = await tool.execute({
      taskOrSmell:
        "coincidental cohesion logical cohesion unrelated functions dumped in one module",
    });
    const cohesionText = cohesionResponse.content[0]?.text ?? "";
    assert.match(cohesionText, /Functional Cohesion over Coincidental & Logical Cohesion/);

    const fodOodResponse = await tool.execute({
      taskOrSmell:
        "function oriented design vs object oriented design stateless pipeline vs stateful class",
    });
    const fodOodText = fodOodResponse.content[0]?.text ?? "";
    assert.match(
      fodOodText,
      /Function-Oriented vs Object-Oriented Design Selection \(FOD vs OOD\) \[Software Design & Modeling\]/,
    );
    assert.match(fodOodText, /`software-design-and-modeling`/);

    const dfdResponse = await tool.execute({
      taskOrSmell: "data flow diagram dfd balancing black hole miracle direct database access",
    });
    const dfdText = dfdResponse.content[0]?.text ?? "";
    assert.match(dfdText, /Data Flow Diagram \(DFD Level 0\/1\) Balancing & Anomaly Audit/);

    const umlResponse = await tool.execute({
      taskOrSmell: "async multi-service race condition sequence diagram state machine lifecycle",
    });
    const umlText = umlResponse.content[0]?.text ?? "";
    assert.match(umlText, /UML Behavioral Modeling \(Sequence & State Machine Diagrams\)/);

    const uiResponse = await tool.execute({
      taskOrSmell: "user interface cli ux memory load reversible dry-run consistency",
    });
    const uiText = uiResponse.content[0]?.text ?? "";
    assert.match(uiText, /User Interface & CLI UX Golden Rules \(Mandel & Shneiderman\)/);
  });

  void it("recommends Phase 3 complexity metrics, guard clauses, parameter objects, two-pass code review, and OWASP security rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const nestingResponse = await tool.execute({
      taskOrSmell: "deeply nested if else arrow anti-pattern high cyclomatic complexity",
    });
    const nestingText = nestingResponse.content[0]?.text ?? "";
    assert.match(
      nestingText,
      /Guard Clauses & Bounded Complexity \(Nesting <= 4, McCabe CC <= 20\) \[Coding & Complexity Standard\]/,
    );
    assert.match(nestingText, /`anti-slop-guardrails`/);

    const paramsResponse = await tool.execute({
      taskOrSmell: "long parameter list function taking 7 positional arguments",
    });
    const paramsText = paramsResponse.content[0]?.text ?? "";
    assert.match(paramsText, /Parameter Objects over Long Parameter Lists \(<= 5 Parameters\)/);

    const reviewResponse = await tool.execute({
      taskOrSmell: "code review checklist large pull request static analysis",
    });
    const reviewText = reviewResponse.content[0]?.text ?? "";
    assert.match(reviewText, /Two-Pass Code Review \(Automated Gates Before Human Logic Review\)/);

    const injectionResponse = await tool.execute({
      taskOrSmell: "sql injection command injection eval shell execution untrusted input",
    });
    const injectionText = injectionResponse.content[0]?.text ?? "";
    assert.match(
      injectionText,
      /Injection & Dynamic Execution Prevention \(OWASP Parameterized Boundaries\) \[Security & Metrics Practice\]/,
    );
    assert.match(injectionText, /`secure-coding-and-metrics`/);

    const ssrfResponse = await tool.execute({
      taskOrSmell: "path traversal ssrf untrusted file path or webhook url",
    });
    const ssrfText = ssrfResponse.content[0]?.text ?? "";
    assert.match(ssrfText, /Path Traversal & SSRF Containment/);

    const metricsResponse = await tool.execute({
      taskOrSmell: "halstead volume maintainability index software complexity metrics",
    });
    const metricsText = metricsResponse.content[0]?.text ?? "";
    assert.match(
      metricsText,
      /Composite Maintainability Metrics \(McCabe CC, Halstead Volume & MI\)/,
    );
  });

  void it("recommends Phase 4 V&V, Equivalence Partitioning, BVA, Decision Tables, State Transitions, Basis Path, and Integration Stubs/Drivers", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const vvResponse = await tool.execute({
      taskOrSmell: "verification vs validation static review vs dynamic acceptance testing",
    });
    const vvText = vvResponse.content[0]?.text ?? "";
    assert.match(
      vvText,
      /Verification vs Validation \(V&V\) & 4-Level Test Pairing \[TDD & Testing Practice\]/,
    );
    assert.match(vvText, /`tdd-and-testing`/);

    const happyPathResponse = await tool.execute({
      taskOrSmell: "ai only wrote one happy path test missing negative error branch coverage",
    });
    const happyPathText = happyPathResponse.content[0]?.text ?? "";
    assert.match(
      happyPathText,
      /Error-Path & Branch Coverage Mandate \(Eliminating Single Happy-Path Slop\)/,
    );

    const epBvaResponse = await tool.execute({
      taskOrSmell:
        "equivalence partitioning boundary value analysis min max off by one range input",
    });
    const epBvaText = epBvaResponse.content[0]?.text ?? "";
    assert.match(
      epBvaText,
      /Equivalence Partitioning \(EP\) & Boundary Value Analysis \(4n\+1, Robust 6n\+1, Worst-Case 5\^n\) \[Test Design Technique\]/,
    );
    assert.match(epBvaText, /`software-testing-techniques`/);

    const decisionResponse = await tool.execute({
      taskOrSmell: "complex multi condition business rules combinatorics decision table",
    });
    const decisionText = decisionResponse.content[0]?.text ?? "";
    assert.match(decisionText, /Decision Table Testing \(Multi-Condition Business Rule Matrices\)/);

    const stateResponse = await tool.execute({
      taskOrSmell: "stateful workflow invalid state transition sequence login lockout",
    });
    const stateText = stateResponse.content[0]?.text ?? "";
    assert.match(
      stateText,
      /State Transition Testing \(Stateful Lifecycles & Invalid-Transition Guards\)/,
    );

    const whiteBoxResponse = await tool.execute({
      taskOrSmell: "white box basis path cyclomatic complexity branch condition loop testing",
    });
    const whiteBoxText = whiteBoxResponse.content[0]?.text ?? "";
    assert.match(whiteBoxText, /White-Box Basis Path, Branch\/Condition Coverage & Loop Testing/);

    const integrationResponse = await tool.execute({
      taskOrSmell: "top down stubs bottom up drivers smoke sanity regression integration testing",
    });
    const integrationText = integrationResponse.content[0]?.text ?? "";
    assert.match(
      integrationText,
      /Incremental Integration \(Top-Down Stubs, Bottom-Up Drivers\) & Smoke \/ Sanity \/ Regression Strategy/,
    );
  });

  void it("recommends Phase 5 SCM baselines, SemVer breaking-change rules, 4 maintenance categories, legacy reverse engineering, and Lehman complexity prevention", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);

    const scmResponse = await tool.execute({
      taskOrSmell: "scm baseline change control impact analysis release tag",
    });
    const scmText = scmResponse.content[0]?.text ?? "";
    assert.match(
      scmText,
      /SCM Baselines, Formal Change Control & Impact Analysis \[SCM & Maintenance Practice\]/,
    );
    assert.match(scmText, /`software-maintenance-and-scm`/);

    const maintResponse = await tool.execute({
      taskOrSmell: "corrective adaptive perfective preventive software maintenance types",
    });
    const maintText = maintResponse.content[0]?.text ?? "";
    assert.match(
      maintText,
      /4-Category Software Maintenance Strategy \(Corrective, Adaptive, Perfective, Preventive\)/,
    );

    const revEngResponse = await tool.execute({
      taskOrSmell:
        "undocumented legacy codebase reverse engineering re-engineering extract architecture",
    });
    const revEngText = revEngResponse.content[0]?.text ?? "";
    assert.match(
      revEngText,
      /Legacy Reverse Engineering & Re-engineering Pipeline \(xim arch import -> Characterization -> Forward Slice\)/,
    );

    const semverResponse = await tool.execute({
      taskOrSmell: "semantic versioning semver major minor patch breaking API migration",
    });
    const semverText = semverResponse.content[0]?.text ?? "";
    assert.match(
      semverText,
      /Semantic Versioning \(SemVer 2\.0\.0\) & Expand-and-Contract Breaking Changes/,
    );

    const lehmanResponse = await tool.execute({
      taskOrSmell: "lehman laws software evolution rising complexity maintenance cost",
    });
    const lehmanText = lehmanResponse.content[0]?.text ?? "";
    assert.match(
      lehmanText,
      /Lehman's Laws & Proactive Complexity Decay Prevention \(Belady-Lehman Model\)/,
    );
  });

  void it("recommends comprehensive Java fundamentals, OOP, collections, NIO files, java.time, and concurrency rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const primitiveResponse = await tool.execute({
      taskOrSmell: "java == wrapper comparison autoboxing BigDecimal money StringBuilder loop",
      language: "java",
    });
    assert.match(
      primitiveResponse.content[0]?.text ?? "",
      /Primitive vs Wrapper Discipline, BigDecimal Money & StringBuilder Loops \[Java Idiom\]/,
    );

    const oopResponse = await tool.execute({
      taskOrSmell:
        "magic int string status constants deep java inheritance abstract class vs interface",
      language: "java",
    });
    assert.match(
      oopResponse.content[0]?.text ?? "",
      /OOP Pillars: Interfaces, Rich Enums, Composition & Encapsulation \[Java Idiom\]/,
    );

    const collectionsResponse = await tool.execute({
      taskOrSmell:
        "java ArrayList vs LinkedList HashMap HashSet ConcurrentModificationException comparator sorting",
      language: "java",
    });
    assert.match(
      collectionsResponse.content[0]?.text ?? "",
      /Java Collections, Generics \(PECS\) & Comparator Sorting \[Java Idiom\]/,
    );

    const ioTimeResponse = await tool.execute({
      taskOrSmell:
        "java FileInputStream BufferedReader java.io.File try-with-resources SimpleDateFormat",
      language: "java",
    });
    assert.match(
      ioTimeResponse.content[0]?.text ?? "",
      /Try-With-Resources, NIO\.2 Files\/Path & java\.time Discipline \[Java Idiom\]/,
    );

    const concurrencyResponse = await tool.execute({
      taskOrSmell:
        "spawning raw new Thread race condition shared mutable state ExecutorService virtual threads",
      language: "java",
    });
    assert.match(
      concurrencyResponse.content[0]?.text ?? "",
      /Thread-Safe Concurrency, ExecutorService & Java 21\+ Virtual Threads \[Java Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "java-best-practices",
      sections: ["Collections", "Files"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /ArrayList/);
    assert.match(sectionText, /java\.nio\.file\.Files/);
  });

  void it("recommends comprehensive Go fundamentals, slices, maps, structs, defer/io, and concurrency/testing rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const varsResponse = await tool.execute({
      taskOrSmell:
        "go variable shadowing := magic integer constants typed iota utf8 rune indexing slog",
      language: "go",
    });
    assert.match(
      varsResponse.content[0]?.text ?? "",
      /Variables, Typed Constants \(iota\), Runes & Structured Logging \[Go Idiom\]/,
    );

    const slicesMapsResponse = await tool.execute({
      taskOrSmell:
        "panic assignment to entry in nil map go slice append shared backing array preallocate make",
      language: "go",
    });
    assert.match(
      slicesMapsResponse.content[0]?.text ?? "",
      /Slice Capacity Preallocation, Backing-Array Aliasing & Nil-Map Safety \[Go Idiom\]/,
    );

    const structsResponse = await tool.execute({
      taskOrSmell:
        "mixing value and pointer receivers go struct copying sync.Mutex struct embedding",
      language: "go",
    });
    assert.match(
      structsResponse.content[0]?.text ?? "",
      /Structs, Value vs Pointer Receivers & Composition Embedding \[Go Idiom\]/,
    );

    const deferIoResponse = await tool.execute({
      taskOrSmell: "defer file.Close inside go loop naked return streaming io.Reader io.Writer",
      language: "go",
    });
    assert.match(
      deferIoResponse.content[0]?.text ?? "",
      /Functions, Defer Loop Hygiene & Streaming io\.Reader\/io\.Writer \[Go Idiom\]/,
    );

    const concurrencyResponse = await tool.execute({
      taskOrSmell:
        "closing go channel from receiver concurrent map data race mutex vs channel table-driven t.Run",
      language: "go",
    });
    assert.match(
      concurrencyResponse.content[0]?.text ?? "",
      /Channel Ownership, Mutex vs Channel Choice & Table-Driven Subtests \[Go Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "go-best-practices",
      sections: ["Slices", "Maps"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /slices\.Clone/);
    assert.match(sectionText, /make\(map/);
  });

  void it("recommends comprehensive Python fundamentals, match/functions, collections/generators, classes/StrEnum, and pathlib/datetime/venv rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const typesResponse = await tool.execute({
      taskOrSmell:
        "python is vs == truthiness zero treated like None float Decimal currency string loop",
      language: "python",
    });
    assert.match(
      typesResponse.content[0]?.text ?? "",
      /Types, Truthiness \(is None\), Decimal Money & f-String Safety \[Python Idiom\]/,
    );

    const controlResponse = await tool.execute({
      taskOrSmell:
        "mutable default list argument python def late binding closure match case keyword-only",
      language: "python",
    });
    assert.match(
      controlResponse.content[0]?.text ?? "",
      /Control Flow, Structural Pattern Matching \(match\/case\) & Safe Function Signatures \[Python Idiom\]/,
    );

    const collectionsResponse = await tool.execute({
      taskOrSmell:
        "membership check in python list instead of set modifying dict while iterating generator yield deque",
      language: "python",
    });
    assert.match(
      collectionsResponse.content[0]?.text ?? "",
      /Collections \(list, tuple, set, dict, deque\), Comprehensions & Lazy Generators \[Python Idiom\]/,
    );

    const classesResponse = await tool.execute({
      taskOrSmell:
        "class attribute mutable list shared across python instances StrEnum diamond inheritance",
      language: "python",
    });
    assert.match(
      classesResponse.content[0]?.text ?? "",
      /Classes, Frozen Dataclasses, StrEnum & Composition Over Deep Inheritance \[Python Idiom\]/,
    );

    const ioDateResponse = await tool.execute({
      taskOrSmell:
        "naive python datetime.now utcnow open encoding utf-8 pathlib path traversal venv uv",
      language: "python",
    });
    assert.match(
      ioDateResponse.content[0]?.text ?? "",
      /Pathlib UTF-8 File I\/O, Timezone-Aware UTC Datetimes, Safe JSON\/RegEx & VirtualEnvs \[Python Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "python-best-practices",
      sections: ["Collections", "File Handling"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /collections\.deque/);
    assert.match(sectionText, /is_relative_to/);
  });

  void it("recommends comprehensive Rust fundamentals, control flow, collections/Entry API, traits/lifetimes, and concurrency/Tokio rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const basicsResponse = await tool.execute({
      taskOrSmell:
        "unnecessary let mut integer overflow numeric cast truncation byte indexing rust utf8 string",
      language: "rust",
    });
    assert.match(
      basicsResponse.content[0]?.text ?? "",
      /Immutability by Default, Checked Arithmetic & UTF-8 String Discipline \[Rust Idiom\]/,
    );

    const controlResponse = await tool.execute({
      taskOrSmell:
        "deeply nested match if let pyramids uninitialized mutable variable let-else must_use",
      language: "rust",
    });
    assert.match(
      controlResponse.content[0]?.text ?? "",
      /Expression-Oriented Control Flow, let-else Guards & Exhaustive match \[Rust Idiom\]/,
    );

    const collectionsResponse = await tool.execute({
      taskOrSmell:
        "double HashMap lookup contains_key insert index out of bounds panic Vec with_capacity Entry API",
      language: "rust",
    });
    assert.match(
      collectionsResponse.content[0]?.text ?? "",
      /Collections \(Vec, HashMap Entry API, BTreeMap\) & Zero-Allocation Iterators \[Rust Idiom\]/,
    );

    const traitsResponse = await tool.execute({
      taskOrSmell:
        "ad-hoc conversion methods From TryFrom Display Box dyn Trait lifetime annotations Cow",
      language: "rust",
    });
    assert.match(
      traitsResponse.content[0]?.text ?? "",
      /Standard Traits \(From\/TryFrom\/Display\/AsRef\), Static Dispatch & Lifetime Elision \[Rust Idiom\]/,
    );

    const ioConcurrencyResponse = await tool.execute({
      taskOrSmell:
        "blocking std::fs inside async tokio task BufReader thread::scope clippy warnings",
      language: "rust",
    });
    assert.match(
      ioConcurrencyResponse.content[0]?.text ?? "",
      /Buffered Path I\/O, Scoped Threads, Async Tokio Safety & Clippy Gate \[Rust Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "rust-best-practices",
      sections: ["Data Structures", "File I/O"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /Entry/);
    assert.match(sectionText, /BufReader/);
  });

  void it("recommends comprehensive TypeScript primitives/nullish, arrays/tuples/enums, functions/classes, generics/utility-types, and NodeNext/tsconfig rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const primitivesResponse = await tool.execute({
      taskOrSmell:
        "logical OR clobbering 0 empty string nullish coalescing unknown vs void evolving let bigint",
      language: "typescript",
    });
    assert.match(
      primitivesResponse.content[0]?.text ?? "",
      /Primitive, Special \(unknown\/never\/void\) & Nullish Coalescing \(\?\?\) Discipline \[TypeScript Idiom\]/,
    );

    const collectionsResponse = await tool.execute({
      taskOrSmell:
        "typescript numeric enum reverse mapping unchecked array index access mutating array parameter labeled tuple",
      language: "typescript",
    });
    assert.match(
      collectionsResponse.content[0]?.text ?? "",
      /Readonly Arrays, Labeled Tuples, noUncheckedIndexedAccess & as const Over enum \[TypeScript Idiom\]/,
    );

    const oopFnResponse = await tool.execute({
      taskOrSmell:
        "missing explicit return type module boundary hungarian interface prefix missing override keyword function overload",
      language: "typescript",
    });
    assert.match(
      oopFnResponse.content[0]?.text ?? "",
      /Explicit Module-Boundary Function Types, Interfaces vs Type Aliases & Classes \[TypeScript Idiom\]/,
    );

    const genericsResponse = await tool.execute({
      taskOrSmell:
        "single-use unconstrained generic type parameter hand-duplicating partial picked interface keyof template literal",
      language: "typescript",
    });
    assert.match(
      genericsResponse.content[0]?.text ?? "",
      /Constrained Generics, Built-In Utility Types, keyof & Template Literal Types \[TypeScript Idiom\]/,
    );

    const esmResponse = await tool.execute({
      taskOrSmell:
        "missing .js extension relative ESM imports NodeNext circular value import catch error DefinitelyTyped @types",
      language: "typescript",
    });
    assert.match(
      esmResponse.content[0]?.text ?? "",
      /Strict tsconfig, import type, NodeNext ESM & DefinitelyTyped \(@types\) Hygiene \[TypeScript Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "typescript-best-practices",
      sections: ["Utility Types", "DefinitelyTyped"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /ReturnType/);
    assert.match(sectionText, /noUncheckedIndexedAccess/);
  });

  void it("recommends comprehensive React JSX/keys/conditionals, hooks (useState/useReducer/useRef/useEffect/useContext), forms/router, and memoization rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const jsxResponse = await tool.execute({
      taskOrSmell:
        "array index key on dynamic reorderable react list numeric 0 leaked into DOM nested child component",
      language: "typescript",
      framework: "react-nextjs",
    });
    assert.match(
      jsxResponse.content[0]?.text ?? "",
      /JSX Purity, Stable List Keys & Safe Conditional Rendering \[React \/ Next\.js Idiom\]/,
    );

    const stateHooksResponse = await tool.execute({
      taskOrSmell:
        "stale closure bug setCount coupled useState booleans useReducer timer id useRef",
      language: "typescript",
      framework: "react-nextjs",
    });
    assert.match(
      stateHooksResponse.content[0]?.text ?? "",
      /Functional State Updates, useReducer State Machines & useRef Non-Render State \[React \/ Next\.js Idiom\]/,
    );

    const effectResponse = await tool.execute({
      taskOrSmell:
        "missing AbortController subscription cleanup react useEffect infinite re-render exhaustive-deps",
      language: "typescript",
      framework: "react-nextjs",
    });
    assert.match(
      effectResponse.content[0]?.text ?? "",
      /External-Only useEffect Synchronization, Cleanup & key-Based State Reset \[React \/ Next\.js Idiom\]/,
    );

    const contextMemoResponse = await tool.execute({
      taskOrSmell:
        "giant monolithic React Context re-rendering prop drilling useMemo useCallback Custom Hooks",
      language: "typescript",
      framework: "react-nextjs",
    });
    assert.match(
      contextMemoResponse.content[0]?.text ?? "",
      /Focused Contexts \(useContext\), Custom Hooks & Measured Memoization \[React \/ Next\.js Idiom\]/,
    );

    const formsRouterResponse = await tool.execute({
      taskOrSmell:
        "div with onClick instead of semantic button form onSubmit pagination filter URL search params CSS Modules XSS",
      language: "typescript",
      framework: "react-nextjs",
    });
    assert.match(
      formsRouterResponse.content[0]?.text ?? "",
      /Accessible Forms, URL-Driven Router State & Scoped CSS Styling \[React \/ Next\.js Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "react-nextjs-best-practices",
      sections: ["Memoization", "Forms"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /useCallback/);
    assert.match(sectionText, /useSearchParams/);
  });

  void it("recommends comprehensive Modern Angular pipes/defer, HttpClient/router, typed forms, and Legacy AngularJS 1.x maintenance/migration rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const pipesDeferResponse = await tool.execute({
      taskOrSmell:
        "impure filter orderBy pipe inside angular template expression hostDirectives defer viewport",
      language: "typescript",
      framework: "angular",
    });
    assert.match(
      pipesDeferResponse.content[0]?.text ?? "",
      /Pure Pipes, Host\/Attribute Directives & Deferrable Views \(@defer\) \[Angular Idiom\]/,
    );

    const httpRouterResponse = await tool.execute({
      taskOrSmell:
        "legacy HttpClientModule class-based HttpInterceptor ActivatedRoute paramMap subscribe CanActivateFn",
      language: "typescript",
      framework: "angular",
    });
    assert.match(
      httpRouterResponse.content[0]?.text ?? "",
      /Functional HttpClient Interceptors, Lazy Router & Component Input Binding \[Angular Idiom\]/,
    );

    const formsResponse = await tool.execute({
      taskOrSmell:
        "untyped FormGroup nullable reset presentational component injecting HttpClient mixing ngModel reactive form",
      language: "typescript",
      framework: "angular",
    });
    assert.match(
      formsResponse.content[0]?.text ?? "",
      /Strictly Typed Non-Nullable Reactive Forms & Smart\/Presentational Split \[Angular Idiom\]/,
    );

    const firewallResponse = await tool.execute({
      taskOrSmell:
        "mixing AngularJS $scope ng-controller ng-repeat ng-model into modern Angular UpgradeModule migration",
      framework: "angularjs",
    });
    assert.match(
      firewallResponse.content[0]?.text ?? "",
      /AngularJS 1\.x vs Modern Angular Firewall & Strangler-Fig Migration \(@angular\/upgrade\) \[Angular Idiom\]/,
    );

    const legacyMaintenanceResponse = await tool.execute({
      taskOrSmell:
        "angularjs $scope prototype dot-rule bug slow digest cycle ng-repeat table track by ng-options $sce",
      framework: "angularjs",
    });
    assert.match(
      legacyMaintenanceResponse.content[0]?.text ?? "",
      /Legacy AngularJS 1\.x Maintenance: \.component\(\) controllerAs, track by & \$sce Hygiene \[Angular Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "angularjs",
      sections: ["Reactive Forms", "Legacy AngularJS 1.x"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /NonNullableFormBuilder/);
    assert.match(sectionText, /controllerAs/);
  });

  void it("recommends comprehensive Vue 3.5+ directives, events/forms/fallthrough, slots/KeepAlive/Teleport, lifecycle/useTemplateRef/provide-inject, and HTTP/Router/Transition rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const directivesResponse = await tool.execute({
      taskOrSmell: "placing v-if and v-for on the same element vue template v-html XSS v-show",
      language: "typescript",
      framework: "vue",
    });
    assert.match(
      directivesResponse.content[0]?.text ?? "",
      /Template Directives Hygiene: Keyed v-for, v-if vs v-show & Safe Bindings \[Vue Idiom\]/,
    );

    const eventsFormsResponse = await tool.execute({
      taskOrSmell:
        "div with @click instead of semantic form @submit.prevent fallthrough inheritAttrs scoped CSS",
      language: "typescript",
      framework: "vue",
    });
    assert.match(
      eventsFormsResponse.content[0]?.text ?? "",
      /Event Modifiers, Semantic Form Inputs, v-model Modifiers & Scoped Fallthrough \[Vue Idiom\]/,
    );

    const slotsDynamicResponse = await tool.execute({
      taskOrSmell:
        "scoped slots defineSlots dynamic component shallowRef unbounded KeepAlive modal Teleport",
      language: "typescript",
      framework: "vuejs",
    });
    assert.match(
      slotsDynamicResponse.content[0]?.text ?? "",
      /Typed Slots \(defineSlots\), Dynamic Components, KeepAlive & Teleport \[Vue Idiom\]/,
    );

    const lifecycleProvideResponse = await tool.execute({
      taskOrSmell:
        "registering Vue onMounted after await missing onUnmounted cleanup useTemplateRef InjectionKey provide inject",
      language: "typescript",
      framework: "vuejs",
    });
    assert.match(
      lifecycleProvideResponse.content[0]?.text ?? "",
      /Lifecycle Cleanup, useTemplateRef & Typed InjectionKey Provide\/Inject \[Vue Idiom\]/,
    );

    const httpRouterTransitionResponse = await tool.execute({
      taskOrSmell:
        "race condition fetch inside Vue onMounted AbortController legacy next() Vue Router guard TransitionGroup",
      language: "typescript",
      framework: "pinia",
    });
    assert.match(
      httpRouterTransitionResponse.content[0]?.text ?? "",
      /Abortable Async HTTP, Lazy Vue Router Guards & Accessible Transitions \[Vue Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "vuejs",
      sections: ["Slots", "Vue Router"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /defineSlots/);
    assert.match(sectionText, /beforeEach/);
  });

  void it("recommends Data Structures & Algorithms (Big-O/arrays, Hash Map indexing, Deque/Stack, Sorting/Binary Search, Trees/Heaps, Graph Shortest Paths, DAG/Union-Find/MST, and DP/NP-Hard) rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const bigOResponse = await tool.execute({
      taskOrSmell:
        "choosing Big-O time space complexity cache locality contiguous array vs pointer linked list",
    });
    assert.match(
      bigOResponse.content[0]?.text ?? "",
      /Asymptotic Big-O Selection & Cache-Friendly Contiguous Arrays Over Linked Lists \[DSA & Complexity Practice\]/,
    );

    const hashResponse = await tool.execute({
      taskOrSmell: "nested array find includes O(n^2) loop join slow duplicate membership lookup",
    });
    assert.match(
      hashResponse.content[0]?.text ?? "",
      /Hash Map & Hash Set Indexing Over Nested O\(n\^2\) Scans \[DSA & Complexity Practice\]/,
    );

    const queueStackResponse = await tool.execute({
      taskOrSmell:
        "using Array.shift() or list.pop(0) FIFO queue O(n) dequeue deep recursion stack overflow",
    });
    assert.match(
      queueStackResponse.content[0]?.text ?? "",
      /O\(1\) Deque \/ Ring-Buffer Queues & Iterative Explicit Stacks \[DSA & Complexity Practice\]/,
    );

    const sortSearchResponse = await tool.execute({
      taskOrSmell:
        "hand-rolling bubble sort quicksort instead of stdlib sort binary search midpoint overflow counting radix",
    });
    assert.match(
      sortSearchResponse.content[0]?.text ?? "",
      /Standard-Library Sorting, Overflow-Safe Binary Search & Non-Comparative Sorts \[DSA & Complexity Practice\]/,
    );

    const treeHeapResponse = await tool.execute({
      taskOrSmell:
        "unbalanced BST degenerating to O(n) ordered range query AVL BTreeMap streaming top-k heap",
    });
    assert.match(
      treeHeapResponse.content[0]?.text ?? "",
      /Balanced Search Trees \(AVL \/ B-Tree\), Tree Traversals & Heap Top-K Selection \[DSA & Complexity Practice\]/,
    );

    const shortestPathResponse = await tool.execute({
      taskOrSmell:
        "graph shortest path unweighted weighted negative cycle BFS Dijkstra Bellman-Ford Floyd-Warshall",
    });
    assert.match(
      shortestPathResponse.content[0]?.text ?? "",
      /Graph Representations & Shortest-Path Selector \(BFS vs Dijkstra vs Bellman-Ford vs Floyd-Warshall\) \[DSA & Complexity Practice\]/,
    );

    const dagMstResponse = await tool.execute({
      taskOrSmell:
        "dependency graph cycle detection DAG topological sort Kahn Union-Find Kruskal Prim MST",
    });
    assert.match(
      dagMstResponse.content[0]?.text ?? "",
      /DAG Topological Sort, Cycle Detection, Disjoint Set \(Union-Find\) & Minimum Spanning Trees \[DSA & Complexity Practice\]/,
    );

    const dpResponse = await tool.execute({
      taskOrSmell:
        "exponential O(2^n) naive recursion overlapping subproblems memoization tabulation traveling salesman",
    });
    assert.match(
      dpResponse.content[0]?.text ?? "",
      /Dynamic Programming \(Memoization \/ Tabulation\), Greedy Proofs & NP-Hard Complexity Bounds \[DSA & Complexity Practice\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "dsa",
      sections: ["Shortest-Path", "Dynamic Programming"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /Bellman-Ford/);
    assert.match(sectionText, /Tabulation/);
  });

  void it("recommends comprehensive HTML5 head/metadata, semantic landmarks/dialog, links/iframes/images, tables/lists, forms/validation, SVG/Canvas/media, Web APIs, and ARIA accessibility rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const headResponse = await tool.execute({
      taskOrSmell:
        "missing html lang attribute UTF-8 charset viewport render-blocking script in head",
      language: "html",
    });
    assert.match(
      headResponse.content[0]?.text ?? "",
      /Document Head, UTF-8 Charset, Viewport, Script Defer\/Module & Style Guide \[HTML Idiom\]/,
    );

    const semanticsResponse = await tool.execute({
      taskOrSmell:
        "div soup instead of semantic main nav header skipped h1 h3 heading modal dialog details",
      language: "html",
    });
    assert.match(
      semanticsResponse.content[0]?.text ?? "",
      /Semantic Landmarks, Heading Hierarchy & Native Interactive Elements \(<dialog> \/ <details>\) \[HTML Idiom\]/,
    );

    const linksMediaImgResponse = await tool.execute({
      taskOrSmell:
        "target _blank without rel noopener unsandboxed iframe CLS layout shift img width height picture srcset",
      language: "html5",
    });
    assert.match(
      linksMediaImgResponse.content[0]?.text ?? "",
      /Safe Hyperlinks, Sandboxed Iframes & Responsive CLS-Free Images \(<picture> \/ srcset\) \[HTML Idiom\]/,
    );

    const tableListResponse = await tool.execute({
      taskOrSmell:
        "using html table for page layout missing th scope caption dl dt dd description list",
      language: "html5",
    });
    assert.match(
      tableListResponse.content[0]?.text ?? "",
      /Accessible Data Tables \(<caption>, <th scope>\) & Semantic Lists \(<ul>, <ol>, <dl>\) \[HTML Idiom\]/,
    );

    const formsResponse = await tool.execute({
      taskOrSmell:
        "input missing explicit label placeholder used like label button inside form missing type autocomplete",
      language: "html",
    });
    assert.match(
      formsResponse.content[0]?.text ?? "",
      /Accessible Forms, Explicit <label>, Fieldsets, Autocomplete & Input Constraints \[HTML Idiom\]/,
    );

    const graphicsMediaResponse = await tool.execute({
      taskOrSmell:
        "blurry canvas missing devicePixelRatio SVG icon viewBox video missing track captions unmuted autoplay",
      language: "html",
    });
    assert.match(
      graphicsMediaResponse.content[0]?.text ?? "",
      /Vector SVG vs HiDPI Canvas Graphics & Accessible Captioned Media \(<video> \/ <audio>\) \[HTML Idiom\]/,
    );

    const webApisResponse = await tool.execute({
      taskOrSmell:
        "storing JWT access token in localStorage XSS main-thread freeze Web Worker EventSource SSE geolocation",
      language: "html",
    });
    assert.match(
      webApisResponse.content[0]?.text ?? "",
      /HTML5 Web APIs Hygiene: Web Storage XSS Rule, Web Workers, SSE & Geolocation \[HTML Idiom\]/,
    );

    const ariaResponse = await tool.execute({
      taskOrSmell:
        "div with role button tabindex=1 positive focus order missing skip link aria-live aria-describedby",
      framework: "react",
    });
    assert.match(
      ariaResponse.content[0]?.text ?? "",
      /First Rule of ARIA, Keyboard Focus Order & WCAG Contrast \/ Landmark Accessibility \[HTML Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "a11y",
      sections: ["Accessible Forms", "Web APIs"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /fieldset/);
    assert.match(sectionText, /HttpOnly/);
  });

  void it("recommends ux-engineering-and-usability rules and expands ui-ux group in GetKnowledgeTool", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());
    const getTool = new GetKnowledgeTool(repository);

    const formUxResponse = await tool.execute({
      taskOrSmell:
        "premature red validation error on first keystroke blocking paste in password or otp field missing inputmode autocomplete",
    });
    const formUxText = formUxResponse.content[0]?.text ?? "";
    assert.match(
      formUxText,
      /## Reward-Early Punish-Late Form UX, HTML Input Ergonomics \(autocomplete\/inputmode\) & Paste Safety \[UX Engineering & Usability Principle\]/,
    );
    assert.match(formUxText, /`ux-engineering-and-usability`/);

    const microcopyResponse = await tool.execute({
      taskOrSmell:
        "exposing raw HTTP 500 or SQL error code to end users vague OK Yes modal button labels unhelpful blank empty state",
    });
    assert.match(
      microcopyResponse.content[0]?.text ?? "",
      /## Action-Oriented UX Writing, 3-Part Error Recovery Microcopy & Constructive Empty States \[UX Engineering & Usability Principle\]/,
    );

    const cognitiveLawsResponse = await tool.execute({
      taskOrSmell:
        "sluggish interaction latency exceeding 400ms breaking flow doherty threshold dumping raw config flags tesler law",
    });
    assert.match(
      cognitiveLawsResponse.content[0]?.text ?? "",
      /## Cognitive Load & Speed Laws: Doherty Threshold \(< 400ms\), Miller's Chunking & Tesler's Law \[UX Engineering & Usability Principle\]/,
    );

    const heartMetricsResponse = await tool.execute({
      taskOrSmell:
        "measuring only vanity pageviews without google heart task success rate time-on-task or usability testing",
    });
    assert.match(
      heartMetricsResponse.content[0]?.text ?? "",
      /## Google HEART UX Metrics \(Goals-Signals-Metrics\), 5-User Task Testing & Cognitive Walkthroughs \[UX Engineering & Usability Principle\]/,
    );

    const uiUxResponse = await getTool.execute({ slug: "ui-ux" });
    assert.equal(uiUxResponse.isError, undefined);
    const uiUxText = uiUxResponse.content[0]?.text ?? "";
    assert.match(uiUxText, /<!-- playbook: ui-design-principles \(principle\) -->/);
    assert.match(uiUxText, /<!-- playbook: ux-engineering-and-usability \(principle\) -->/);
    assert.match(uiUxText, /<!-- playbook: design-system-context-engine \(principle\) -->/);
    assert.equal(uiUxText.includes("Note: Playbook(s) not found"), false);
  });

  void it("recommends mvc-and-presentation-patterns rules and resolves mvc/mvvm/mvp/mvt in GetKnowledgeTool", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());
    const getTool = new GetKnowledgeTool(repository);

    const scopeResponse = await tool.execute({
      taskOrSmell:
        "confusing mvc presentation pattern with whole-system clean or hexagonal architecture",
    });
    const scopeText = scopeResponse.content[0]?.text ?? "";
    assert.match(
      scopeText,
      /## System Architecture vs Presentation Patterns \(Macro vs Edge Scope Boundary\) \[Presentation & Web Pattern\]/,
    );
    assert.match(scopeText, /`mvc-and-presentation-patterns`/);

    const fatControllerResponse = await tool.execute({
      taskOrSmell:
        "fat controller mixing sql queries external http calls and business rules god activerecord model",
    });
    assert.match(
      fatControllerResponse.content[0]?.text ?? "",
      /## Classic GUI MVC vs Server-Side Web MVC & Thin-Controller Service Boundary \[Presentation & Web Pattern\]/,
    );

    const mvvmResponse = await tool.execute({
      taskOrSmell:
        "massive viewmodel holding direct ui view reference two-way data binding cycle storm mvvm",
    });
    assert.match(
      mvvmResponse.content[0]?.text ?? "",
      /## Model-View-ViewModel \(MVVM\) & Reactive State Binding \[Presentation & Web Pattern\]/,
    );

    const adrResponse = await tool.execute({
      taskOrSmell:
        "bloated 15-method rest controller class mixing domain calls and http status serialization action-domain-responder",
    });
    assert.match(
      adrResponse.content[0]?.text ?? "",
      /## Action-Domain-Responder \(ADR Pattern\) for Single-Action HTTP \/ JSON APIs \[Presentation & Web Pattern\]/,
    );

    const mvcSectionsResponse = await getTool.execute({
      slug: "mvc",
      sections: ["Thin-Controller", "MVVM"],
    });
    assert.equal(mvcSectionsResponse.isError, undefined);
    const mvcSectionsText = mvcSectionsResponse.content[0]?.text ?? "";
    assert.match(mvcSectionsText, /Thin Controller/);
    assert.match(mvcSectionsText, /Model-View-ViewModel/);
    assert.equal(mvcSectionsText.includes("Note: Playbook(s) not found"), false);

    const mobileEnterpriseResponse = await tool.execute({
      taskOrSmell:
        "ios massive view controller navigation deep link mvvm-c viper clean swift android kotlin mvi uistate",
    });
    assert.match(
      mobileEnterpriseResponse.content[0]?.text ?? "",
      /## Enterprise Mobile Native Presentation \(Swift MVVM-C, VIPER \/ Clean Swift VIP & Kotlin MVI\) \[Presentation & Web Pattern\]/,
    );

    const blocEnterpriseResponse = await tool.execute({
      taskOrSmell:
        "flutter enterprise team standardization bloc business logic component event in state out flutter_bloc",
    });
    assert.match(
      blocEnterpriseResponse.content[0]?.text ?? "",
      /## Cross-Platform & TUI Event-Driven State Machines \(Flutter BLoC, Riverpod & Terminal MVU\) \[Presentation & Web Pattern\]/,
    );

    const frontendEnterpriseResponse = await tool.execute({
      taskOrSmell:
        "enterprise react micro-frontend custom hook viewmodel tanstack query angular component signals rxjs",
    });
    assert.match(
      frontendEnterpriseResponse.content[0]?.text ?? "",
      /## Enterprise Frontend Standardization \(React Custom-Hook ViewModels vs Angular Component-Service MVVM\) \[Presentation & Web Pattern\]/,
    );

    const bffEnterpriseResponse = await tool.execute({
      taskOrSmell:
        "mobile web clients overfetching multiple microservices bff backend for frontend spring boot mapstruct mediatr",
    });
    assert.match(
      bffEnterpriseResponse.content[0]?.text ?? "",
      /## Decoupled API Presentation & Backend-for-Frontend \(BFF, DTO Mapping & CQRS Endpoints\) \[Presentation & Web Pattern\]/,
    );

    const bffSectionsResponse = await getTool.execute({
      slug: "bff",
      sections: ["Enterprise", "BFF"],
    });
    assert.equal(bffSectionsResponse.isError, undefined);
    assert.match(bffSectionsResponse.content[0]?.text ?? "", /Backend for Frontend/);
  });

  void it("recommends Software Architecture Guild styles, DDD/boundaries, C4/fitness/Team Topologies rules, and expands arch-guild in GetKnowledgeTool", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());
    const getTool = new GetKnowledgeTool(repository);

    const microkernelResponse = await tool.execute({
      taskOrSmell: "core host with extensible plugin modules and extension points microkernel",
    });
    const microkernelText = microkernelResponse.content[0]?.text ?? "";
    assert.match(
      microkernelText,
      /## Microkernel Architecture \(Plugin \/ Extension-Point Monolith\) \[Architectural Style\]/,
    );
    assert.match(microkernelText, /`architectural-styles`/);

    const aclResponse = await tool.execute({
      taskOrSmell:
        "protecting core bounded context from legacy erp schema pollution anti-corruption layer",
    });
    const aclText = aclResponse.content[0]?.text ?? "";
    assert.match(
      aclText,
      /## Context Mapping & Anti-Corruption Layer \(ACL\) \[DDD & Boundary Architecture\]/,
    );
    assert.match(aclText, /`domain-driven-design-and-boundaries`/);

    const outboxResponse = await tool.execute({
      taskOrSmell:
        "dual-write bug between database commit and kafka event publish transactional outbox",
    });
    assert.match(
      outboxResponse.content[0]?.text ?? "",
      /## Transactional Outbox \/ Inbox Reliability & Consumer-Driven Contract Evolution \[DDD & Boundary Architecture\]/,
    );

    const c4Response = await tool.execute({
      taskOrSmell: "zoomable architecture diagrams system context container component c4 model",
    });
    const c4Text = c4Response.content[0]?.text ?? "";
    assert.match(
      c4Text,
      /## C4 Hierarchical Architecture Visualization \(Context -> Container -> Component -> Code\) \[Architecture Modeling & Governance\]/,
    );
    assert.match(c4Text, /`architecture-governance-c4-and-fitness`/);

    const conwayResponse = await tool.execute({
      taskOrSmell:
        "siloed frontend backend dba teams causing cross-team handoff bottlenecks inverse conway team topologies",
    });
    assert.match(
      conwayResponse.content[0]?.text ?? "",
      /## Conway's Law, Inverse Conway Maneuver & Team Topologies Alignment \[Architecture Modeling & Governance\]/,
    );

    const archGuildResponse = await getTool.execute({ slug: "arch-guild" });
    assert.equal(archGuildResponse.isError, undefined);
    const archGuildText = archGuildResponse.content[0]?.text ?? "";
    assert.match(archGuildText, /<!-- playbook: architectural-styles \(architecture\) -->/);
    assert.match(
      archGuildText,
      /<!-- playbook: domain-driven-design-and-boundaries \(architecture\) -->/,
    );
    assert.match(
      archGuildText,
      /<!-- playbook: architecture-governance-c4-and-fitness \(architecture\) -->/,
    );
    assert.equal(archGuildText.includes("Note: Playbook(s) not found"), false);
  });

  void it("recommends design-system-context-engine rules for ADS AI context engine, xcss primitives, and static UI styling standards", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());

    const contextEngineResponse = await tool.execute({
      taskOrSmell: "prevent ai ui slop design tokens xcss primitives mcp context engine",
    });
    const contextText = contextEngineResponse.content[0]?.text ?? "";
    assert.match(contextText, /`design-system-context-engine`/);

    const stylingResponse = await tool.execute({
      taskOrSmell:
        "ban dynamic runtime styles important overrides raw hex values ui styling standard",
    });
    const stylingText = stylingResponse.content[0]?.text ?? "";
    assert.match(stylingText, /`design-system-context-engine`/);
  });

  void it("recommends enterprise UML Class Diagram pragmatism rules across paradigm, layer ROI, abstraction level, and reverse engineering", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());
    const getTool = new GetKnowledgeTool(repository);

    const paradigmResponse = await tool.execute({
      taskOrSmell:
        "when to draw uml class diagram oop java csharp vs react component tree go struct composition orm erd",
    });
    assert.match(
      paradigmResponse.content[0]?.text ?? "",
      /## Enterprise UML Class Diagram Selection by Language Paradigm & Layer ROI \[Software Design & Modeling\]/,
    );

    const abstractionResponse = await tool.execute({
      taskOrSmell:
        "cluttered uml class diagram stuffed with getters setters constructors json dtos conceptual vs specification",
    });
    assert.match(
      abstractionResponse.content[0]?.text ?? "",
      /## Conceptual Domain Model vs Specification Design Level & Anti-Boilerplate Rules \[Software Design & Modeling\]/,
    );

    const directionResponse = await tool.execute({
      taskOrSmell:
        "project-wide manual uml class diagram rotting out of sync forward engineering core engine vs reverse engineering",
    });
    assert.match(
      directionResponse.content[0]?.text ?? "",
      /## Forward Core-Engine Sketching vs Automated Reverse-Engineered Class Diagrams \[Software Design & Modeling\]/,
    );

    const nonOverlapResponse = await tool.execute({
      taskOrSmell:
        "uml diagram arrows overlapping colinearly or crossing over each other orthogonal connectors",
    });
    assert.match(
      nonOverlapResponse.content[0]?.text ?? "",
      /## Non-Overlapping & Non-Crossing UML Orthogonal Connector Layout \[Software Design & Modeling\]/,
    );

    const classDiagramResponse = await getTool.execute({
      slug: "class-diagram",
      sections: ["Class Diagram"],
    });
    assert.equal(classDiagramResponse.isError, undefined);
    assert.match(classDiagramResponse.content[0]?.text ?? "", /Enterprise UML Class Diagram/);
  });

  void it("recommends AWS Trustworthy & Responsible AI rules across veracity, explainability, controllability, privacy, and trust scoring", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());
    const getTool = new GetKnowledgeTool(repository);

    const veracityResponse = await tool.execute({
      taskOrSmell:
        "llm hallucination unverified ai output veracity robustness grounding schema validation",
    });
    assert.match(veracityResponse.content[0]?.text ?? "", /`trustworthy-and-responsible-ai`/);

    const sectionsResponse = await getTool.execute({
      slug: "trustworthy-ai",
      sections: ["Controllability", "Explainability"],
    });
    assert.equal(sectionsResponse.isError, undefined);
    assert.match(sectionsResponse.content[0]?.text ?? "", /Explainability/);
  });
});
