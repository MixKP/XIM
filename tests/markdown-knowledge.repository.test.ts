import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { frontmatterParserService } from "../src/adapters/class/knowledge/frontmatter-parser-service.js";
import { markdownLintService } from "../src/adapters/class/knowledge/markdown-lint-service.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { knowledgeService } from "../src/domain/class/knowledge/knowledge-service.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const BUILT_IN_KNOWLEDGE_DIR = path.join(PACKAGE_ROOT, "knowledge");

void describe("MarkdownKnowledgeRepository", () => {
  void it("loads all 8 core playbooks, 77 catalog/language/framework/owasp/workflow guides, and all 477 classified rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);

    const allSummaries = await repository.findSummaries();
    assert.equal(allSummaries.length, 85);
    assert.ok(
      allSummaries.every((summary) => summary.tags.length > 0),
      "Every built-in playbook must parse non-empty tags (including multi-line Prettier arrays)",
    );

    const coreSummaries = await repository.findSummaries({ onlyCore: true });
    assert.equal(coreSummaries.length, 8);
    assert.ok(coreSummaries.every((summary) => summary.isCore));
    assert.ok(coreSummaries.some((summary) => summary.slug === "tdd-and-testing"));
    assert.ok(coreSummaries.some((summary) => summary.slug === "requirements-and-sdlc"));

    assert.equal(knowledgeService.isKnowledgeCategory("testing"), true);
    const testingSummaries = await repository.findSummaries({ category: "testing" });
    assert.equal(testingSummaries.length, 2);
    assert.ok(testingSummaries.some((summary) => summary.slug === "tdd-and-testing"));
    assert.ok(testingSummaries.some((summary) => summary.slug === "software-testing-techniques"));

    const antiSlopSummaries = await repository.findSummaries({ category: "anti-slop" });
    assert.equal(antiSlopSummaries.length, 2);
    assert.ok(antiSlopSummaries.some((summary) => summary.slug === "technical-debt-management"));

    const principleSummaries = await repository.findSummaries({ category: "principle" });
    assert.equal(principleSummaries.length, 9);

    const architectureSummaries = await repository.findSummaries({ category: "architecture" });
    assert.equal(architectureSummaries.length, 9);
    assert.ok(
      architectureSummaries.some((summary) => summary.slug === "mvc-and-presentation-patterns"),
    );
    assert.ok(
      architectureSummaries.some(
        (summary) => summary.slug === "domain-driven-design-and-boundaries",
      ),
    );
    assert.ok(
      architectureSummaries.some(
        (summary) => summary.slug === "architecture-governance-c4-and-fitness",
      ),
    );

    const languageSummaries = await repository.findSummaries({ category: "language" });
    assert.equal(languageSummaries.length, 14);

    const frameworkSummaries = await repository.findSummaries({ category: "framework" });
    assert.equal(frameworkSummaries.length, 12);

    assert.equal(knowledgeService.isKnowledgeCategory("owasp"), true);
    const owaspSummaries = await repository.findSummaries({ category: "owasp" });
    assert.equal(owaspSummaries.length, 24);

    const microservicesMatches = await repository.findSummaries({ tag: "microservices" });
    assert.equal(microservicesMatches.length, 1);
    assert.equal(microservicesMatches[0]?.slug, "architectural-styles");

    const adpMatches = await repository.findSummaries({ tag: "adp" });
    assert.equal(adpMatches.length, 1);
    assert.equal(adpMatches[0]?.slug, "component-and-system-principles");

    const namingMatches = await repository.findSummaries({ tag: "naming" });
    assert.equal(namingMatches.length, 1);
    assert.equal(namingMatches[0]?.slug, "naming-conventions");

    const expectedCatalogs: ReadonlyArray<{
      readonly slug: string;
      readonly expectedCount: number;
      readonly expectedClassification: string;
    }> = [
      {
        slug: "creational-patterns",
        expectedCount: 5,
        expectedClassification: "GoF Creational",
      },
      {
        slug: "structural-patterns",
        expectedCount: 7,
        expectedClassification: "GoF Structural",
      },
      {
        slug: "behavioral-patterns",
        expectedCount: 10,
        expectedClassification: "GoF Behavioral",
      },
      {
        slug: "clean-code-architecture",
        expectedCount: 3,
        expectedClassification: "Architectural (Non-GoF)",
      },
      {
        slug: "architectural-styles",
        expectedCount: 10,
        expectedClassification: "Architectural Style",
      },
      {
        slug: "mvc-and-presentation-patterns",
        expectedCount: 12,
        expectedClassification: "Presentation & Web Pattern",
      },
      {
        slug: "domain-driven-design-and-boundaries",
        expectedCount: 8,
        expectedClassification: "DDD & Boundary Architecture",
      },
      {
        slug: "architecture-governance-c4-and-fitness",
        expectedCount: 8,
        expectedClassification: "Architecture Modeling & Governance",
      },
      {
        slug: "design-system-context-engine",
        expectedCount: 8,
        expectedClassification: "AI Design System & Context Engine Principle",
      },
      {
        slug: "trustworthy-and-responsible-ai",
        expectedCount: 8,
        expectedClassification: "Trustworthy & Responsible AI Principle",
      },
      {
        slug: "oop-and-functional-principles",
        expectedCount: 4,
        expectedClassification: "Programming Principle",
      },
      {
        slug: "component-and-system-principles",
        expectedCount: 2,
        expectedClassification: "Component Principle",
      },
      {
        slug: "data-structures-and-algorithms",
        expectedCount: 8,
        expectedClassification: "DSA & Complexity Practice",
      },
      {
        slug: "data-science-and-ai-engineering",
        expectedCount: 8,
        expectedClassification: "Data Science & AI Idiom",
      },
      {
        slug: "database-sql-nosql-best-practices",
        expectedCount: 8,
        expectedClassification: "Database & Query Idiom",
      },
      {
        slug: "postgresql-best-practices",
        expectedCount: 8,
        expectedClassification: "PostgreSQL Idiom",
      },
      {
        slug: "cloud-aws-and-data-interchange",
        expectedCount: 8,
        expectedClassification: "Cloud & Data Format Idiom",
      },
      {
        slug: "typescript-best-practices",
        expectedCount: 12,
        expectedClassification: "TypeScript Idiom",
      },
      {
        slug: "html-best-practices",
        expectedCount: 8,
        expectedClassification: "HTML Idiom",
      },
      {
        slug: "css-styling-best-practices",
        expectedCount: 8,
        expectedClassification: "CSS & Styling Idiom",
      },
      {
        slug: "ui-components-and-howto-recipes",
        expectedCount: 8,
        expectedClassification: "UI Component Idiom",
      },
      {
        slug: "javascript-best-practices",
        expectedCount: 8,
        expectedClassification: "JavaScript Idiom",
      },
      {
        slug: "c-cpp-best-practices",
        expectedCount: 8,
        expectedClassification: "C / C++ Idiom",
      },
      {
        slug: "csharp-dotnet-best-practices",
        expectedCount: 8,
        expectedClassification: "C# / .NET Idiom",
      },
      {
        slug: "php-best-practices",
        expectedCount: 8,
        expectedClassification: "PHP Idiom",
      },
      {
        slug: "kotlin-best-practices",
        expectedCount: 8,
        expectedClassification: "Kotlin Idiom",
      },
      {
        slug: "bash-shell-best-practices",
        expectedCount: 8,
        expectedClassification: "Bash / Shell Idiom",
      },
      {
        slug: "java-best-practices",
        expectedCount: 8,
        expectedClassification: "Java Idiom",
      },
      {
        slug: "python-best-practices",
        expectedCount: 8,
        expectedClassification: "Python Idiom",
      },
      {
        slug: "go-best-practices",
        expectedCount: 8,
        expectedClassification: "Go Idiom",
      },
      {
        slug: "rust-best-practices",
        expectedCount: 8,
        expectedClassification: "Rust Idiom",
      },
      {
        slug: "vue-best-practices",
        expectedCount: 8,
        expectedClassification: "Vue Idiom",
      },
      {
        slug: "angular-best-practices",
        expectedCount: 8,
        expectedClassification: "Angular Idiom",
      },
      {
        slug: "react-nextjs-best-practices",
        expectedCount: 8,
        expectedClassification: "React / Next.js Idiom",
      },
      {
        slug: "bootstrap-best-practices",
        expectedCount: 8,
        expectedClassification: "Bootstrap Idiom",
      },
      {
        slug: "asp-aspnet-best-practices",
        expectedCount: 8,
        expectedClassification: "ASP / ASP.NET Idiom",
      },
      {
        slug: "dotnet-framework-best-practices",
        expectedCount: 8,
        expectedClassification: ".NET Framework Idiom",
      },
      {
        slug: "nestjs-best-practices",
        expectedCount: 3,
        expectedClassification: "NestJS Idiom",
      },
      {
        slug: "express-hono-best-practices",
        expectedCount: 3,
        expectedClassification: "Hono / Express Idiom",
      },
      {
        slug: "spring-boot-best-practices",
        expectedCount: 3,
        expectedClassification: "Spring Boot Idiom",
      },
      {
        slug: "fastapi-best-practices",
        expectedCount: 3,
        expectedClassification: "FastAPI Idiom",
      },
      {
        slug: "django-best-practices",
        expectedCount: 8,
        expectedClassification: "Django Idiom",
      },
      {
        slug: "go-http-frameworks-best-practices",
        expectedCount: 3,
        expectedClassification: "Go HTTP Idiom",
      },
      {
        slug: "git-workflow",
        expectedCount: 4,
        expectedClassification: "Workflow Pattern",
      },
      {
        slug: "project-bootstrap",
        expectedCount: 3,
        expectedClassification: "Workflow Pattern",
      },
      {
        slug: "technical-debt-management",
        expectedCount: 4,
        expectedClassification: "Anti-Debt Practice",
      },
      {
        slug: "tdd-and-testing",
        expectedCount: 6,
        expectedClassification: "TDD & Testing Practice",
      },
      {
        slug: "requirements-and-sdlc",
        expectedCount: 5,
        expectedClassification: "Requirements & SDLC Practice",
      },
      {
        slug: "engineering-principles",
        expectedCount: 3,
        expectedClassification: "Software Design Principle",
      },
      {
        slug: "software-design-and-modeling",
        expectedCount: 8,
        expectedClassification: "Software Design & Modeling",
      },
      {
        slug: "anti-slop-guardrails",
        expectedCount: 3,
        expectedClassification: "Coding & Complexity Standard",
      },
      {
        slug: "secure-coding-and-metrics",
        expectedCount: 5,
        expectedClassification: "Security & Metrics Practice",
      },
      {
        slug: "cybersecurity-and-appsec",
        expectedCount: 6,
        expectedClassification: "Cybersecurity & AppSec Defense",
      },
      {
        slug: "software-testing-techniques",
        expectedCount: 5,
        expectedClassification: "Test Design Technique",
      },
      {
        slug: "software-maintenance-and-scm",
        expectedCount: 5,
        expectedClassification: "SCM & Maintenance Practice",
      },
      {
        slug: "owasp-01-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-02-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-03-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-04-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-05-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-06-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-07-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-08-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-09-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-10-2025",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2025",
      },
      {
        slug: "owasp-01-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-02-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-03-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-04-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-05-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-06-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-07-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-08-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-09-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-10-2021",
        expectedCount: 2,
        expectedClassification: "OWASP Top 10:2021",
      },
      {
        slug: "owasp-devsecops-guideline",
        expectedCount: 8,
        expectedClassification: "OWASP DevSecOps Guideline",
      },
      {
        slug: "owasp-wstg-testing-guide",
        expectedCount: 8,
        expectedClassification: "OWASP Web Security Testing Guide",
      },
      {
        slug: "owasp-cheat-sheet-series",
        expectedCount: 8,
        expectedClassification: "OWASP Cheat Sheet Series",
      },
      {
        slug: "owasp-asvs-verification-standard",
        expectedCount: 8,
        expectedClassification: "OWASP Application Security Verification Standard",
      },
      {
        slug: "ui-design-principles",
        expectedCount: 12,
        expectedClassification: "UI & Design System Principle",
      },
      {
        slug: "ux-engineering-and-usability",
        expectedCount: 10,
        expectedClassification: "UX Engineering & Usability Principle",
      },
      {
        slug: "isc2-cybersecurity-fundamentals",
        expectedCount: 8,
        expectedClassification: "ISC2 Cybersecurity Foundation",
      },
      {
        slug: "thai-cybersecurity-and-pdpa-compliance",
        expectedCount: 6,
        expectedClassification: "Thai Cybersecurity & Privacy Compliance",
      },
    ];

    let totalPatternCount = 0;
    for (const catalog of expectedCatalogs) {
      const entry = await repository.findBySlug(catalog.slug);
      assert.ok(entry !== null, `Missing playbook '${catalog.slug}'`);
      assert.equal(entry.patterns.length, catalog.expectedCount);
      for (const rule of entry.patterns) {
        assert.equal(rule.classification, catalog.expectedClassification);
        assert.ok(rule.problemSignals.length > 0, `Empty problemSignals on ${rule.patternName}`);
        assert.ok(rule.whenToUse.length > 0, `Empty whenToUse on ${rule.patternName}`);
        assert.ok(rule.stopRule.length > 0, `Empty stopRule on ${rule.patternName}`);
      }
      totalPatternCount += entry.patterns.length;
    }

    assert.equal(totalPatternCount, 477);
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("howto"),
      "ui-components-and-howto-recipes",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("ui-components"),
      "ui-components-and-howto-recipes",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("widgets"),
      "ui-components-and-howto-recipes",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("css"), "css-styling-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("sass"), "css-styling-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("tailwind"),
      "css-styling-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("bootstrap"),
      "bootstrap-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("bootstrap5"),
      "bootstrap-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("bootstrap4"),
      "bootstrap-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("bootstrap3"),
      "bootstrap-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("bs5"), "bootstrap-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("js"), "javascript-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("jquery"), "javascript-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("nodejs"), "javascript-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("sql"),
      "database-sql-nosql-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("mysql"),
      "database-sql-nosql-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("postgresql"),
      "postgresql-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("postgres"),
      "postgresql-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("pg"), "postgresql-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("psql"), "postgresql-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("pgadmin"), "postgresql-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("mongodb"),
      "database-sql-nosql-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("c"), "c-cpp-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("cpp"), "c-cpp-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("csharp"),
      "csharp-dotnet-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("dotnet"),
      "csharp-dotnet-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("asp"), "asp-aspnet-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("classic-asp"),
      "asp-aspnet-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("aspnet"), "asp-aspnet-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("aspnetcore"),
      "asp-aspnet-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("razor"), "asp-aspnet-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("razor-pages"),
      "asp-aspnet-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("webpages"),
      "asp-aspnet-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("webforms"),
      "asp-aspnet-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("blazor"), "asp-aspnet-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("netfx"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("netframework"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("dotnet-framework"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("net48"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("wcf"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("ef6"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("winforms"),
      "dotnet-framework-best-practices",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("wpf"),
      "dotnet-framework-best-practices",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("php"), "php-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("kotlin"), "kotlin-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("django"), "django-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("numpy"),
      "data-science-and-ai-engineering",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("pandas"),
      "data-science-and-ai-engineering",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("r"), "data-science-and-ai-engineering");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("genai"),
      "data-science-and-ai-engineering",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("bash"), "bash-shell-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("aws"),
      "cloud-aws-and-data-interchange",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("xml"),
      "cloud-aws-and-data-interchange",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("json"),
      "cloud-aws-and-data-interchange",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("html"), "html-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("html5"), "html-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("a11y"), "html-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("aria"), "html-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("dsa"),
      "data-structures-and-algorithms",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("algorithms"),
      "data-structures-and-algorithms",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("big-o"),
      "data-structures-and-algorithms",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("vuejs"), "vue-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("pinia"), "vue-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("angularjs"), "angular-best-practices");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ng"), "angular-best-practices");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("design"),
      "software-design-and-modeling",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("modeling"),
      "software-design-and-modeling",
    );
    for (const trustworthyAlias of [
      "trustworthy-ai",
      "responsible-ai",
      "ai-trust",
      "trust-score",
      "explainability",
      "veracity",
      "controllability",
      "ai-governance",
      "ai-safety",
      "ai-fairness",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(trustworthyAlias),
        "trustworthy-and-responsible-ai",
      );
    }
    const trustworthyGuide = await repository.findBySlug("trustworthy-and-responsible-ai");
    const trustworthyContent = trustworthyGuide?.content ?? "";
    for (const marker of [
      "Transparency",
      "Explainability",
      "Controllability",
      "Veracity",
      "Fairness",
      "Privacy",
    ]) {
      assert.equal(
        trustworthyContent.includes(marker),
        true,
        `Expected ${marker} in Trustworthy & Responsible AI playbook`,
      );
    }
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("dfd"), "software-design-and-modeling");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("uml"), "software-design-and-modeling");
    for (const umlClassAlias of [
      "class-diagram",
      "class-diagrams",
      "uml-class",
      "erd",
      "er-diagram",
      "domain-model",
      "reverse-uml",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(umlClassAlias),
        "software-design-and-modeling",
      );
    }
    const designGuide = await repository.findBySlug("software-design-and-modeling");
    const designContent = designGuide?.content ?? "";
    for (const marker of [
      "Conceptual",
      "Specification",
      "ER Diagram",
      "Forward Engineering",
      "Reverse Engineering",
      "Composition",
    ]) {
      assert.equal(
        designContent.includes(marker),
        true,
        `Expected ${marker} in Software Design & Modeling playbook`,
      );
    }
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("mvc"), "mvc-and-presentation-patterns");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("mvp"), "mvc-and-presentation-patterns");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("mvvm"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("mvt"), "mvc-and-presentation-patterns");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("presentation"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("presentation-patterns"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("presentation-architecture"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("viewmodel"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("view-model"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("action-domain-responder"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("fat-controller"),
      "mvc-and-presentation-patterns",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("thin-controller"),
      "mvc-and-presentation-patterns",
    );
    for (const enterprisePresentationAlias of [
      "mvi",
      "mvu",
      "mvvm-c",
      "mvvmc",
      "viper",
      "vip",
      "clean-swift",
      "tca",
      "bloc",
      "flutter-bloc",
      "bff",
      "backend-for-frontend",
      "repr",
      "enterprise-presentation",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(enterprisePresentationAlias),
        "mvc-and-presentation-patterns",
      );
    }
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("adr"), "requirements-and-sdlc");
    const mvcGuide = await repository.findBySlug("mvc-and-presentation-patterns");
    const mvcContent = mvcGuide?.content ?? "";
    for (const marker of [
      "Reenskaug",
      "Thin Controller",
      "Model-View-Template",
      "Passive View",
      "Model-View-ViewModel",
      "Action-Domain-Responder",
      "Unidirectional",
      "Hexagonal",
      "MVVM-C",
      "VIPER",
      "Clean Swift",
      "Model-View-Intent",
      "BLoC",
      "Backend for Frontend",
      "TanStack Query",
      "MediatR",
      "MapStruct",
    ]) {
      assert.equal(
        mvcContent.includes(marker),
        true,
        `Expected ${marker} in MVC & Presentation Patterns playbook`,
      );
    }
    for (const styleAlias of [
      "microkernel",
      "plugin-architecture",
      "service-based",
      "space-based",
      "pipes-and-filters",
      "pipeline-architecture",
    ]) {
      assert.equal(knowledgeService.resolvePlaybookSlugAlias(styleAlias), "architectural-styles");
    }
    for (const dddAlias of [
      "ddd",
      "domain-driven-design",
      "bounded-context",
      "bounded-contexts",
      "context-map",
      "acl",
      "anti-corruption-layer",
      "event-storming",
      "aggregates",
      "saga",
      "sagas",
      "outbox",
      "transactional-outbox",
      "connascence",
      "boundaries",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(dddAlias),
        "domain-driven-design-and-boundaries",
      );
    }
    for (const governanceAlias of [
      "c4",
      "c4-model",
      "4+1",
      "viewpoints",
      "atam",
      "fitness",
      "fitness-functions",
      "architecture-governance",
      "conway",
      "conways-law",
      "team-topologies",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(governanceAlias),
        "architecture-governance-c4-and-fitness",
      );
    }
    const expectedArchGuildSlugs = [
      "architectural-styles",
      "domain-driven-design-and-boundaries",
      "architecture-governance-c4-and-fitness",
    ];
    for (const guildGroupAlias of [
      "arch-guild",
      "architecture-guild",
      "software-architecture-guild",
    ]) {
      assert.deepEqual(
        knowledgeService.resolvePlaybookGroupSlugs(guildGroupAlias),
        expectedArchGuildSlugs,
      );
    }
    const archGuildEntries = await repository.findManyBySlugs(["arch-guild"]);
    assert.deepEqual(
      archGuildEntries.map((entry) => entry.slug),
      expectedArchGuildSlugs,
    );
    const stylesGuide = await repository.findBySlug("architectural-styles");
    const stylesContent = stylesGuide?.content ?? "";
    for (const marker of [
      "Pipes & Filters",
      "Microkernel",
      "Service-Based",
      "Space-Based",
      "Broker",
      "Mediator",
    ]) {
      assert.equal(
        stylesContent.includes(marker),
        true,
        `Expected ${marker} in Architectural Styles playbook`,
      );
    }
    const dddGuide = await repository.findBySlug("domain-driven-design-and-boundaries");
    const dddContent = dddGuide?.content ?? "";
    for (const marker of [
      "Core Subdomain",
      "Bounded Context",
      "Anti-Corruption Layer",
      "Event Storming",
      "Aggregate Root",
      "Khononov",
      "Saga",
      "Transactional Outbox",
    ]) {
      assert.equal(
        dddContent.includes(marker),
        true,
        `Expected ${marker} in DDD & Boundaries playbook`,
      );
    }
    const governanceGuide = await repository.findBySlug("architecture-governance-c4-and-fitness");
    const governanceContent = governanceGuide?.content ?? "";
    for (const marker of [
      "Everything in software architecture is a trade-off",
      "C4 Model",
      "4+1",
      "ATAM",
      "Fitness Functions",
      "Conformance",
      "Conway's Law",
      "Team Topologies",
    ]) {
      assert.equal(
        governanceContent.includes(marker),
        true,
        `Expected ${marker} in Architecture Governance C4 & Fitness playbook`,
      );
    }
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ui"), "ui-design-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ui-design"), "ui-design-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ux"), "ux-engineering-and-usability");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("ux-engineering"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("usability"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("heuristics"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("nielsen"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("laws-of-ux"),
      "ux-engineering-and-usability",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ia"), "ux-engineering-and-usability");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("microcopy"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("ux-writing"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("form-ux"),
      "ux-engineering-and-usability",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("heart"),
      "ux-engineering-and-usability",
    );
    assert.deepEqual(knowledgeService.resolvePlaybookGroupSlugs("ui-ux"), [
      "ui-design-principles",
      "ux-engineering-and-usability",
      "design-system-context-engine",
    ]);
    assert.deepEqual(knowledgeService.resolvePlaybookGroupSlugs("uiux"), [
      "ui-design-principles",
      "ux-engineering-and-usability",
      "design-system-context-engine",
    ]);
    assert.deepEqual(knowledgeService.resolvePlaybookGroupSlugs("ui-and-ux"), [
      "ui-design-principles",
      "ux-engineering-and-usability",
      "design-system-context-engine",
    ]);
    assert.deepEqual(knowledgeService.resolvePlaybookGroupSlugs("design-systems"), [
      "ui-design-principles",
      "design-system-context-engine",
    ]);
    const uiUxEntries = await repository.findManyBySlugs(["ui-ux"]);
    assert.deepEqual(
      uiUxEntries.map((entry) => entry.slug),
      ["ui-design-principles", "ux-engineering-and-usability", "design-system-context-engine"],
    );
    for (const adsAlias of [
      "ads",
      "atlaskit",
      "ads-mcp",
      "context-engine",
      "ui-context-engine",
      "design-tokens",
      "dtcg",
      "xcss",
      "ui-styling-standard",
      "ui-slop",
      "figma-mcp",
    ]) {
      assert.equal(
        knowledgeService.resolvePlaybookSlugAlias(adsAlias),
        "design-system-context-engine",
      );
    }
    const adsGuide = await repository.findBySlug("design-system-context-engine");
    const adsContent = adsGuide?.content ?? "";
    for (const marker of [
      "@atlaskit/tokens",
      "xcss",
      "Box",
      "Stack",
      "Inline",
      "ads-mcp",
      "ensure-design-token-usage",
      "no-important-styles",
    ]) {
      assert.equal(
        adsContent.includes(marker),
        true,
        `Missing expected ADS context engine marker '${marker}'`,
      );
    }
    const uxGuide = await repository.findBySlug("ux-engineering-and-usability");
    const uxContent = uxGuide?.content ?? "";
    for (const marker of [
      "Nielsen",
      "Doherty Threshold",
      "Tesler",
      "Postel",
      "Peak-End",
      "Information Architecture",
      "Microcopy",
      "Reward Early",
      "100ms",
      "HEART",
    ]) {
      assert.equal(
        uxContent.includes(marker),
        true,
        `Expected ${marker} in UX Engineering & Usability playbook`,
      );
    }
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("design-system"),
      "ui-design-principles",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("figma"), "ui-design-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("hig"), "ui-design-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("apple-hig"), "ui-design-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("coupling"), "engineering-principles");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("cohesion"), "engineering-principles");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("security"),
      "secure-coding-and-metrics",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("a01:2025"), "owasp-01-2025");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("A10-2025"), "owasp-10-2025");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("a06:2021"), "owasp-06-2021");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("A10-2021"), "owasp-10-2021");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("owasp-1-2026"), "owasp-01-2026");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("supply-chain"), "owasp-03-2025");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("devsecops"),
      "owasp-devsecops-guideline",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("owasp-devsecops"),
      "owasp-devsecops-guideline",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("secops"), "owasp-devsecops-guideline");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cicd-security"),
      "owasp-devsecops-guideline",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("pipeline-security"),
      "owasp-devsecops-guideline",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("wstg"), "owasp-wstg-testing-guide");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("owasp-wstg"),
      "owasp-wstg-testing-guide",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("web-security-testing"),
      "owasp-wstg-testing-guide",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("security-testing"),
      "owasp-wstg-testing-guide",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cheatsheet"),
      "owasp-cheat-sheet-series",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cheatsheets"),
      "owasp-cheat-sheet-series",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cheat-sheet"),
      "owasp-cheat-sheet-series",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("owasp-cheatsheet"),
      "owasp-cheat-sheet-series",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("prompt-injection"),
      "owasp-cheat-sheet-series",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("oauth2"), "owasp-cheat-sheet-series");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("csp"), "owasp-cheat-sheet-series");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("asvs"),
      "owasp-asvs-verification-standard",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("owasp-asvs"),
      "owasp-asvs-verification-standard",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("asvs5"),
      "owasp-asvs-verification-standard",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("asvs-5"),
      "owasp-asvs-verification-standard",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("sri"),
      "owasp-asvs-verification-standard",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("webrtc"),
      "owasp-asvs-verification-standard",
    );
    const expectedAllOwaspSlugs: readonly string[] = [
      "owasp-01-2025",
      "owasp-02-2025",
      "owasp-03-2025",
      "owasp-04-2025",
      "owasp-05-2025",
      "owasp-06-2025",
      "owasp-07-2025",
      "owasp-08-2025",
      "owasp-09-2025",
      "owasp-10-2025",
      "owasp-01-2021",
      "owasp-02-2021",
      "owasp-03-2021",
      "owasp-04-2021",
      "owasp-05-2021",
      "owasp-06-2021",
      "owasp-07-2021",
      "owasp-08-2021",
      "owasp-09-2021",
      "owasp-10-2021",
      "owasp-asvs-verification-standard",
      "owasp-cheat-sheet-series",
      "owasp-devsecops-guideline",
      "owasp-wstg-testing-guide",
    ];
    const owaspEntries = await repository.findManyBySlugs(["owasp"]);
    assert.deepEqual(
      owaspEntries.map((entry) => entry.slug),
      expectedAllOwaspSlugs,
    );
    const top10Entries = await repository.findManyBySlugs(["top10"]);
    assert.deepEqual(
      top10Entries.map((entry) => entry.slug),
      expectedAllOwaspSlugs,
    );
    const owasp2025Entries = await repository.findManyBySlugs(["top10-2025"]);
    assert.deepEqual(
      owasp2025Entries.map((entry) => entry.slug),
      expectedAllOwaspSlugs.slice(0, 10),
    );
    const owasp2021Entries = await repository.findManyBySlugs(["top10-2021"]);
    assert.deepEqual(
      owasp2021Entries.map((entry) => entry.slug),
      expectedAllOwaspSlugs.slice(10, 20),
    );
    const owasp012025 = await repository.findBySlug("owasp-01-2025");
    assert.match(owasp012025?.content ?? "", /Mapped CWEs/);
    assert.match(owasp012025?.content ?? "", /40/);
    assert.match(owasp012025?.content ?? "", /CWE-918/);
    assert.match(owasp012025?.content ?? "", /Example Attack Scenarios/);
    const owasp032025 = await repository.findBySlug("owasp-03-2025");
    assert.match(owasp032025?.content ?? "", /CWE-1395/);
    assert.match(owasp032025?.content ?? "", /owasp-03-2025-unpinned-container-image/);
    const owasp102025 = await repository.findBySlug("owasp-10-2025");
    assert.match(owasp102025?.content ?? "", /24/);
    assert.match(owasp102025?.content ?? "", /CWE-636/);
    assert.match(owasp102025?.content ?? "", /Example Attack Scenarios/);
    const owasp062021 = await repository.findBySlug("owasp-06-2021");
    assert.match(owasp062021?.content ?? "", /Vulnerable and Outdated Components/);
    assert.match(owasp062021?.content ?? "", /CWE-1104/);
    assert.match(owasp062021?.content ?? "", /Example Attack Scenarios/);
    const owasp102021 = await repository.findBySlug("owasp-10-2021");
    assert.match(owasp102021?.content ?? "", /Server-Side Request Forgery/);
    assert.match(owasp102021?.content ?? "", /CWE-918/);
    assert.match(owasp102021?.content ?? "", /Example Attack Scenarios/);
    const wstgGuide = await repository.findBySlug("owasp-wstg-testing-guide");
    const wstgContent = wstgGuide?.content ?? "";
    for (const prefix of [
      "WSTG-INFO",
      "WSTG-CONF",
      "WSTG-IDNT",
      "WSTG-ATHN",
      "WSTG-ATHZ",
      "WSTG-SESS",
      "WSTG-INPV",
      "WSTG-ERRH",
      "WSTG-CRYP",
      "WSTG-BUSL",
      "WSTG-CLNT",
      "WSTG-APIT",
    ]) {
      assert.equal(wstgContent.includes(prefix), true, `Expected ${prefix} in WSTG guide`);
    }
    const cheatSheetGuide = await repository.findBySlug("owasp-cheat-sheet-series");
    const cheatSheetContent = cheatSheetGuide?.content ?? "";
    for (const topic of [
      "PKCE",
      "Argon2id",
      "Content-Security-Policy",
      "Prompt Injection",
      "AI Agent",
      "docker.sock",
    ]) {
      assert.equal(
        cheatSheetContent.includes(topic),
        true,
        `Expected ${topic} in OWASP Cheat Sheet Series playbook`,
      );
    }
    const asvsGuide = await repository.findBySlug("owasp-asvs-verification-standard");
    const asvsContent = asvsGuide?.content ?? "";
    for (const marker of [
      "V1",
      "V3",
      "V9",
      "V10",
      "V12",
      "V17",
      "L1",
      "L2",
      "L3",
      "4.0.3",
      "Subresource Integrity",
      "WebRTC",
    ]) {
      assert.equal(
        asvsContent.includes(marker),
        true,
        `Expected ${marker} in OWASP ASVS 5.0 playbook`,
      );
    }
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cybersecurity"),
      "cybersecurity-and-appsec",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("appsec"), "cybersecurity-and-appsec");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("threat-modeling"),
      "cybersecurity-and-appsec",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("csrf"), "cybersecurity-and-appsec");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ssrf"), "cybersecurity-and-appsec");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("metrics"), "secure-coding-and-metrics");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("complexity"),
      "secure-coding-and-metrics",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("review"), "secure-coding-and-metrics");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("code-review"),
      "secure-coding-and-metrics",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("ep"), "software-testing-techniques");
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("bva"), "software-testing-techniques");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("black-box"),
      "software-testing-techniques",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("white-box"),
      "software-testing-techniques",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("coverage"),
      "software-testing-techniques",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("qa"), "software-testing-techniques");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("maintenance"),
      "software-maintenance-and-scm",
    );
    assert.equal(knowledgeService.resolvePlaybookSlugAlias("scm"), "software-maintenance-and-scm");
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("semver"),
      "software-maintenance-and-scm",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("release"),
      "software-maintenance-and-scm",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("reverse-engineering"),
      "software-maintenance-and-scm",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("legacy"),
      "software-maintenance-and-scm",
    );
    const isc2Guide = await repository.findBySlug("isc2-cybersecurity-fundamentals");
    const isc2Content = isc2Guide?.content ?? "";
    for (const marker of ["IAAA", "CPTED", "Mantrap", "Two-Person", "3-2-1", "RTO", "SETA"]) {
      assert.equal(
        isc2Content.includes(marker),
        true,
        `Expected ${marker} in ISC2 Cybersecurity Fundamentals playbook`,
      );
    }
    const thaiLawGuide = await repository.findBySlug("thai-cybersecurity-and-pdpa-compliance");
    const thaiLawContent = thaiLawGuide?.content ?? "";
    for (const marker of [
      "NIST CSF 2.0",
      "NCSA",
      "CII",
      "72",
      "PDPA",
      "Section 26",
      "90",
      "9near",
    ]) {
      assert.equal(
        thaiLawContent.includes(marker),
        true,
        `Expected ${marker} in Thai Cybersecurity & PDPA Compliance playbook`,
      );
    }
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("isc2"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("isc2-cc"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("bcp"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("drp"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cpted"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("rbac"),
      "isc2-cybersecurity-fundamentals",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("thai-law"),
      "thai-cybersecurity-and-pdpa-compliance",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("pdpa"),
      "thai-cybersecurity-and-pdpa-compliance",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("ncsa"),
      "thai-cybersecurity-and-pdpa-compliance",
    );
    assert.equal(
      knowledgeService.resolvePlaybookSlugAlias("cii"),
      "thai-cybersecurity-and-pdpa-compliance",
    );
  });

  void it("allows later knowledge directories to override built-in slugs and add custom guides", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-knowledge-test-"));
    try {
      await writeFile(
        path.join(tempDir, "naming-conventions.md"),
        [
          "---",
          "title: Custom Naming Override",
          "category: naming",
          "tags: [naming, custom]",
          "summary: Project-specific override",
          "isCore: true",
          "---",
          "",
          "# Custom Naming",
        ].join("\n"),
        "utf8",
      );

      await writeFile(
        path.join(tempDir, "api-errors.md"),
        [
          "---",
          "title: API Errors",
          "category: workflow",
          "tags: [api, backend]",
          "summary: Consistent error response contract",
          "isCore: false",
          "---",
          "",
          "# API Errors",
        ].join("\n"),
        "utf8",
      );

      const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR, tempDir]);
      const overridden = await repository.findBySlug("naming-conventions");
      assert.equal(overridden?.title, "Custom Naming Override");

      const summaries = await repository.findSummaries();
      assert.equal(summaries.length, 86);
      assert.ok(summaries.some((summary) => summary.slug === "api-errors"));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("preserves multi-year owasp-xx-2xxx playbooks under unified 'owasp' without overwriting prior years", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-owasp-multi-year-"));
    try {
      await writeFile(
        path.join(tempDir, "owasp-01-2026.md"),
        [
          "---",
          "title: OWASP 01 (2026) AI Prompt Injection",
          "category: owasp",
          "tags: [owasp, owasp-2026, owasp-01-2026]",
          "summary: Hypothetical 2026 #1 entry coexisting with 2025 #1 Broken Access Control.",
          "isCore: false",
          "---",
          "",
          "# OWASP 01 (2026): AI Prompt Injection",
        ].join("\n"),
        "utf8",
      );

      const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR, tempDir]);
      const allOwasp = await repository.findManyBySlugs(["owasp"]);
      assert.equal(allOwasp.length, 25);
      assert.equal(allOwasp[0]?.slug, "owasp-01-2026");
      assert.equal(allOwasp[1]?.slug, "owasp-01-2025");
      assert.equal(allOwasp[10]?.slug, "owasp-10-2025");
      assert.equal(allOwasp[11]?.slug, "owasp-01-2021");
      assert.equal(allOwasp[20]?.slug, "owasp-10-2021");
      assert.equal(allOwasp[21]?.slug, "owasp-asvs-verification-standard");
      assert.equal(allOwasp[22]?.slug, "owasp-cheat-sheet-series");
      assert.equal(allOwasp[23]?.slug, "owasp-devsecops-guideline");
      assert.equal(allOwasp[24]?.slug, "owasp-wstg-testing-guide");

      const year2026 = await repository.findManyBySlugs(["owasp-2026"]);
      assert.deepEqual(
        year2026.map((entry) => entry.slug),
        ["owasp-01-2026"],
      );

      const year2025 = await repository.findManyBySlugs(["owasp-2025"]);
      assert.equal(year2025.length, 10);
      assert.equal(year2025[0]?.slug, "owasp-01-2025");

      const year2021 = await repository.findManyBySlugs(["owasp-2021"]);
      assert.equal(year2021.length, 10);
      assert.equal(year2021[0]?.slug, "owasp-01-2021");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("promotes playbooks configured via corePlaybooks to isCore=true", async () => {
    const repository = new MarkdownKnowledgeRepository(
      [BUILT_IN_KNOWLEDGE_DIR],
      ["architectural-styles"],
    );
    const entry = await repository.findBySlug("architectural-styles");
    assert.equal(entry?.isCore, true);
  });

  void it("passes auditHealth with zero issues on built-in playbooks and flags defective guides", async () => {
    const builtInRepo = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const builtInIssues = await builtInRepo.auditHealth();
    assert.deepEqual(builtInIssues, []);

    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-audit-test-"));
    try {
      await writeFile(
        path.join(tempDir, "broken-guide.md"),
        [
          "---",
          "category: nonexistent-category",
          "patterns:",
          "  - patternName: Incomplete Pattern",
          "---",
          "",
        ].join("\n"),
        "utf8",
      );

      const brokenRepo = new MarkdownKnowledgeRepository([tempDir]);
      const issues = await brokenRepo.auditHealth();
      assert.ok(issues.length >= 5);
      assert.ok(issues.some((issue) => issue.message.includes("Missing explicit 'title'")));
      assert.ok(issues.some((issue) => issue.message.includes("Missing or invalid 'category'")));
      assert.ok(issues.some((issue) => issue.message.includes("missing 'stopRule'")));

      await writeFile(
        path.join(tempDir, "bad-markdown-playbook.md"),
        [
          "---",
          "title: Bad Markdown Playbook",
          "category: workflow",
          "tags: [docs]",
          "summary: Valid frontmatter with broken Markdown heading increment",
          "isCore: false",
          "---",
          "",
          "# Bad Markdown Playbook",
          "",
          "### Skipped Level Two",
          "",
        ].join("\n"),
        "utf8",
      );

      const markdownLintRepo = new MarkdownKnowledgeRepository([tempDir]);
      const markdownIssues = await markdownLintRepo.auditHealth();
      assert.ok(
        markdownIssues.some(
          (issue) => issue.slug === "bad-markdown-playbook" && issue.message.includes("MD001"),
        ),
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("caches loaded entries and hot-reloads immediately when markdown files change", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-cache-test-"));
    try {
      const guidePath = path.join(tempDir, "sample-guide.md");
      await writeFile(
        guidePath,
        [
          "---",
          "title: Version One",
          "category: workflow",
          "tags: [sample]",
          "summary: Initial version",
          "isCore: false",
          "---",
          "",
          "# Version One",
        ].join("\n"),
        "utf8",
      );

      const repository = new MarkdownKnowledgeRepository([tempDir]);
      const firstRead = await repository.findBySlug("sample-guide");
      assert.equal(firstRead?.title, "Version One");

      const cachedRead = await repository.findBySlug("sample-guide");
      assert.equal(cachedRead?.title, "Version One");

      await writeFile(
        guidePath,
        [
          "---",
          "title: Version Two Updated",
          "category: workflow",
          "tags: [sample, updated]",
          "summary: Updated summary text",
          "isCore: false",
          "---",
          "",
          "# Version Two Updated",
        ].join("\n"),
        "utf8",
      );

      const reloadedRead = await repository.findBySlug("sample-guide");
      assert.equal(reloadedRead?.title, "Version Two Updated");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("returns empty recommendations for stopword-only or unrelated queries and matches stemmed tokens", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);

    const stopwordOnly = await repository.recommendPatterns("to in of with the and for or by");
    assert.deepEqual(stopwordOnly, []);

    const unrelated = await repository.recommendPatterns("quantum banana smoothie recipe");
    assert.deepEqual(unrelated, []);

    const stemmed = await repository.recommendPatterns(
      "constructing complex immutable configurations with builders",
    );
    assert.ok(stemmed.length > 0);
    assert.equal(stemmed[0]?.patternName, "Builder");
  });

  void it("parses quoted commas, YAML block arrays, and multiline folded or literal scalars in frontmatter", () => {
    const rawMarkdown = [
      "---",
      "title: Custom YAML Guide",
      "category: workflow",
      'tags: ["clean, architecture", "gof, patterns", plain]',
      "summary: >-",
      "  Multi-line summary describing",
      "  custom engineering guardrails.",
      "isCore: false",
      "patterns:",
      "  - patternName: Custom Guard",
      "    classification: Workflow Pattern",
      "    problemSignals:",
      "      - first block signal",
      "      - second block signal",
      "    whenToUse: >",
      "      Use when validating custom",
      "      YAML frontmatter blocks.",
      "    stopRule: |-",
      "      Keep frontmatter concise.",
      "      Avoid unnecessary nesting.",
      "---",
      "",
      "# Custom YAML Guide",
    ].join("\n");

    const parsed = frontmatterParserService.parseKnowledgeMarkdown(
      rawMarkdown,
      "custom-yaml-guide",
    );
    assert.equal(parsed.title, "Custom YAML Guide");
    assert.deepEqual(parsed.tags, ["clean, architecture", "gof, patterns", "plain"]);
    assert.equal(parsed.summary, "Multi-line summary describing custom engineering guardrails.");
    assert.equal(parsed.patterns.length, 1);
    assert.deepEqual(parsed.patterns[0]?.problemSignals, [
      "first block signal",
      "second block signal",
    ]);
    assert.equal(
      parsed.patterns[0]?.whenToUse,
      "Use when validating custom YAML frontmatter blocks.",
    );
    assert.equal(
      parsed.patterns[0]?.stopRule,
      "Keep frontmatter concise.\nAvoid unnecessary nesting.",
    );

    const blockTagsMarkdown = [
      "---",
      "title: Block Tags Guide",
      "category: workflow",
      "tags:",
      "  - alpha",
      "  - beta",
      "summary: Block list tags",
      "isCore: false",
      "---",
      "",
      "# Body",
    ].join("\n");

    const parsedBlockTags = frontmatterParserService.parseKnowledgeMarkdown(
      blockTagsMarkdown,
      "block-tags",
    );
    assert.deepEqual(parsedBlockTags.tags, ["alpha", "beta"]);
  });

  void it("auto-fixes fixable markdownlint violations via markdownLintService.lintWorkspaceFiles", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-mdlint-fix-"));
    try {
      const docPath = path.join(tempDir, "notes.md");
      await writeFile(docPath, "# Notes   \n\n- item:\n  ```ts\n  const x = 1;\n  ```", "utf8");

      const beforeViolations = await markdownLintService.lintWorkspaceFiles(tempDir, [], false);
      assert.ok(beforeViolations.length >= 2);

      const afterViolations = await markdownLintService.lintWorkspaceFiles(tempDir, [], true);
      assert.deepEqual(afterViolations, []);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("ranks exact multi-word problemSignal phrase matches above repeated prose token overlap", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-rank-phrase-"));
    try {
      await writeFile(
        path.join(tempDir, "exact-signal.md"),
        [
          "---",
          "title: Exact Signal Guide",
          "category: principle",
          "tags: [principle, exact]",
          "summary: Exact phrase match guide.",
          "isCore: false",
          "patterns:",
          "  - patternName: Boundary Parser",
          "    classification: Principle",
          '    problemSignals: ["repeated defensive null and type validation checks scattered"]',
          "    whenToUse: Parse once at boundary.",
          "    stopRule: Avoid wrapper noise.",
          "---",
          "",
          "# Exact Signal Guide",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "verbose-prose.md"),
        [
          "---",
          "title: Verbose Prose Guide",
          "category: principle",
          "tags: [principle, verbose]",
          "summary: Verbose prose overlap guide.",
          "isCore: false",
          "patterns:",
          "  - patternName: Type Validation Form",
          "    classification: Principle",
          '    problemSignals: ["unrelated form check"]',
          "    whenToUse: Use type type type validation validation check check scattered across inner.",
          "    stopRule: Keep forms simple.",
          "---",
          "",
          "# Verbose Prose Guide",
        ].join("\n"),
        "utf8",
      );

      const repository = new MarkdownKnowledgeRepository([tempDir]);
      const ranked = await repository.recommendPatterns({
        problemDescription: "repeated defensive null and type validation checks scattered",
      });
      assert.equal(ranked[0]?.patternName, "Boundary Parser");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
