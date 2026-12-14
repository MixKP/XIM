import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { MarkdownKnowledgeRepository } from "../src/adapters/markdown-knowledge.repository.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const BUILT_IN_KNOWLEDGE_DIR = path.join(PACKAGE_ROOT, "knowledge");

void describe("MarkdownKnowledgeRepository", () => {
  void it("loads all core playbooks and filters by query and tag", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);

    const allSummaries = await repository.findSummaries();
    assert.equal(allSummaries.length, 4);
    assert.ok(allSummaries.every((summary) => summary.isCore));

    const namingMatches = await repository.findSummaries({ tag: "naming" });
    assert.equal(namingMatches.length, 1);
    assert.equal(namingMatches[0]?.slug, "naming-conventions");

    const patternMatches = await repository.findSummaries({ query: "YAGNI" });
    assert.equal(patternMatches.length, 1);
    assert.equal(patternMatches[0]?.slug, "design-pattern-selector");

    const selectorEntry = await repository.findBySlug("design-pattern-selector");
    assert.ok(selectorEntry !== null);
    assert.equal(selectorEntry.patterns.length, 6);
    assert.ok(selectorEntry.patterns.every((rule) => rule.problemSignals.length > 0));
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
      assert.equal(summaries.length, 5);
      assert.equal(summaries[summaries.length - 1]?.slug, "api-errors");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
