import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";
import { RecommendPatternTool } from "../src/mcp/class/tools/recommend-pattern-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const BUILT_IN_KNOWLEDGE_DIR = path.join(PACKAGE_ROOT, "knowledge");

void describe("W3Schools full-domain playbooks (CSS, JS, DB, C/C++, C#, PHP, Kotlin, Django, Data/AI, Bash, Cloud/XML)", () => {
  void it("recommends CSS/Sass/Tailwind/Bootstrap, JavaScript/DOM/Node/jQuery, and SQL/PostgreSQL/MySQL/MongoDB rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const cssResponse = await tool.execute({
      taskOrSmell:
        "deeply nested Sass @import !important specificity war layout thrashing animation without prefers-reduced-motion",
      language: "css",
    });
    assert.match(cssResponse.content[0]?.text ?? "", /\[CSS & Styling Idiom\]/);

    const jsResponse = await tool.execute({
      taskOrSmell:
        "legacy XMLHttpRequest AJAX innerHTML XSS missing AbortController Node.js stream backpressure jQuery migration",
      language: "javascript",
    });
    assert.match(jsResponse.content[0]?.text ?? "", /\[JavaScript Idiom\]/);

    const dbResponse = await tool.execute({
      taskOrSmell:
        "string-concatenated SQL injection slow OFFSET 100000 pagination missing composite B-Tree index MongoDB unbounded embedded array",
    });
    assert.match(dbResponse.content[0]?.text ?? "", /\[Database & Query Idiom\]/);

    const dbSections = await getTool.execute({
      slug: "postgresql",
      sections: ["Keyset", "MongoDB"],
    });
    assert.equal(dbSections.isError, undefined);
    assert.match(dbSections.content[0]?.text ?? "", /SKIP LOCKED|cursor|keyset/i);
    assert.match(dbSections.content[0]?.text ?? "", /MongoDB/);
  });

  void it("recommends C/C++, C#/.NET, PHP, Kotlin, and Django rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const cppResponse = await tool.execute({
      taskOrSmell:
        "naked new delete memory leak strcpy buffer overflow std::unique_ptr ASan UBSan CMake",
      language: "cpp",
    });
    assert.match(cppResponse.content[0]?.text ?? "", /\[C \/ C\+\+ Idiom\]/);

    const csharpResponse = await tool.execute({
      taskOrSmell:
        "blocking .Result .Wait() sync-over-async deadlock new HttpClient socket exhaustion EF Core AsNoTracking captive scoped dependency",
      language: "csharp",
    });
    assert.match(csharpResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const phpResponse = await tool.execute({
      taskOrSmell:
        "missing declare strict_types PDO emulated prepares SQL injection md5 password htmlspecialchars XSS superglobal $_POST",
      language: "php",
    });
    assert.match(phpResponse.content[0]?.text ?? "", /\[PHP Idiom\]/);

    const kotlinResponse = await tool.execute({
      taskOrSmell:
        "Kotlin !! non-null assertion GlobalScope coroutine leak swallowing CancellationException sealed interface when",
      language: "kotlin",
    });
    assert.match(kotlinResponse.content[0]?.text ?? "", /\[Kotlin Idiom\]/);

    const djangoResponse = await tool.execute({
      taskOrSmell:
        "Django ORM N+1 query inside template loop missing select_related prefetch_related DEBUG True settings AUTH_USER_MODEL",
      language: "python",
      framework: "django",
    });
    assert.match(djangoResponse.content[0]?.text ?? "", /\[Django Idiom\]/);

    const djangoSections = await getTool.execute({
      slug: "django",
      sections: ["select_related", "Migrations"],
    });
    assert.equal(djangoSections.isError, undefined);
    assert.match(djangoSections.content[0]?.text ?? "", /prefetch_related/);
    assert.match(djangoSections.content[0]?.text ?? "", /RunPython/);
  });

  void it("recommends Data Science/R/AI/GenAI, Bash/Shell, and AWS Cloud/XML/JSON rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const dataAiResponse = await tool.execute({
      taskOrSmell:
        "Pandas iterrows loop data leakage scaling before train test split untrusted pickle LLM prompt injection RAG",
    });
    assert.match(dataAiResponse.content[0]?.text ?? "", /\[Data Science & AI Idiom\]/);

    const bashResponse = await tool.execute({
      taskOrSmell:
        "unquoted bash variable word splitting missing set -euo pipefail parsing ls output ShellCheck trap EXIT",
      language: "bash",
    });
    assert.match(bashResponse.content[0]?.text ?? "", /\[Bash \/ Shell Idiom\]/);

    const cloudXmlResponse = await tool.execute({
      taskOrSmell:
        "hardcoded AWS IAM AKIA wildcard policy XML External Entity XXE billion laughs XPath injection huge DOM memory",
    });
    assert.match(cloudXmlResponse.content[0]?.text ?? "", /\[Cloud & Data Format Idiom\]/);

    const cloudSections = await getTool.execute({
      slug: "xml",
      sections: ["XXE", "IAM"],
    });
    assert.equal(cloudSections.isError, undefined);
    assert.match(cloudSections.content[0]?.text ?? "", /disallow-doctype-decl|XXE/);
    assert.match(cloudSections.content[0]?.text ?? "", /IAM/);
  });
});
