import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { describe, it } from "node:test";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { HttpArchitectureStudioLauncher } from "../src/adapters/class/architecture/http-architecture-studio-launcher.js";
import { changeVerificationService } from "../src/domain/class/scan/change-verification-service.js";
import { drawioXmlRendererService } from "../src/domain/class/architecture/drawio-xml-renderer-service.js";
import { gitCommitService } from "../src/domain/class/git/git-commit-service.js";
import { pathTextService } from "../src/domain/class/foundation/path-text-service.js";
import { xmlTextService } from "../src/domain/class/foundation/xml-text-service.js";
import type { ArchitectureDiagramSpec } from "../src/domain/model/architecture-diagram.js";
import type { ArchitectureRepository } from "../src/domain/repository/architecture-repository.js";

class FailingSaveArchitectureRepository implements ArchitectureRepository {
  private currentXml: string;
  private shouldFailSave = false;

  public constructor(initialXml: string) {
    this.currentXml = initialXml;
  }

  public setShouldFailSave(value: boolean): void {
    this.shouldFailSave = value;
  }

  public async saveDiagramXml(_filePath: string, xml: string): Promise<void> {
    if (this.shouldFailSave) {
      throw new Error("EACCES: permission denied, open '/private/secret-dir/architecture.drawio'");
    }
    this.currentXml = xml;
    await Promise.resolve();
  }

  public async readDiagramXml(): Promise<string | null> {
    return Promise.resolve(this.currentXml);
  }

  public async scanWorkspaceArchitecture(): Promise<ArchitectureDiagramSpec> {
    return Promise.resolve({
      title: "Fake Architecture",
      layers: [{ id: "domain", label: "Domain", kind: "domain" }],
      nodes: [{ id: "core", label: "Core", layerId: "domain", kind: "domain" }],
      edges: [],
    });
  }
}

void describe("CodeQL security regressions (HTML sanitization, linear-time parsing, and HTTP error redaction)", () => {
  void it("strips unclosed, nested, and entity-encoded HTML tags completely without double-unescaping", () => {
    const unclosed = xmlTextService.stripHtmlTagsToText("Title <script alert(1)");
    assert.equal(unclosed, "Title");
    assert.equal(unclosed.includes("<"), false);
    assert.equal(unclosed.includes(">"), false);

    const nested = xmlTextService.stripHtmlTagsToText("<scr<b>ipt>alert(1)</script>");
    assert.equal(nested.includes("<"), false);
    assert.equal(nested.includes(">"), false);

    const encoded = xmlTextService.stripHtmlTagsToText("&lt;script&gt;alert(1)&lt;/script&gt;");
    assert.equal(encoded.includes("<"), false);
    assert.equal(encoded.includes(">"), false);

    assert.equal(
      xmlTextService.stripHtmlTagsToText("<div>Redis&nbsp;Cache<br/>Cluster</div>"),
      "Redis Cache Cluster",
    );
    assert.equal(
      xmlTextService.unescapeXmlOnce("&amp;lt;script&amp;gt; &amp;quot;ok&amp;quot;"),
      "&lt;script&gt; &quot;ok&quot;",
    );
  });

  void it("preserves equivalence and stays linear-time under adversarial polynomial-ReDoS inputs", () => {
    assert.equal(pathTextService.extractPathBaseName(""), "");
    assert.equal(pathTextService.extractPathBaseName("/"), "");
    assert.equal(pathTextService.extractPathBaseName("///"), "");
    assert.equal(pathTextService.extractPathBaseName("a/b/leaf///"), "leaf");
    assert.equal(pathTextService.extractPathBaseName("C:\\dir\\file.ts\\\\"), "file.ts");

    assert.deepEqual(gitCommitService.parseHumanCommitInput(["feat(api)!: add endpoint"]), {
      type: "feat",
      scope: "api",
      subject: "add endpoint",
      isBreaking: true,
    });
    const emptySubjectParsed = gitCommitService.parseHumanCommitInput(["ci:   "]);
    assert.equal(emptySubjectParsed.type, "ci");
    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp",
          type: emptySubjectParsed.type,
          subject: emptySubjectParsed.subject,
        }),
      /Commit subject is required/,
    );
    const multilineParsed = gitCommitService.parseHumanCommitInput(["feat: title\nbody"]);
    assert.equal(multilineParsed.subject, "feat: title\nbody");

    assert.equal(
      gitCommitService.formatConventionalCommit({
        repoPath: "/tmp",
        type: "fix",
        subject: "trim dots...",
      }).header,
      "fix: trim dots",
    );

    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "src/domain/a.ts",
        1,
        'import fs from "node:fs";',
      ).length,
      1,
    );
    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "/repo/src/cli/a.ts",
        1,
        'import x from "../adapters/foo.js";',
      ).length,
      1,
    );
    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "/repo/src/mcp/a.ts",
        1,
        'import x from "../adapters/foo.js";',
      ).length,
      1,
    );
    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "/repo/src/adapters/a.ts",
        1,
        'import x from "../cli/foo.js";',
      ).length,
      1,
    );
    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "src/domain/.ts",
        1,
        'import fs from "node:fs";',
      ).length,
      0,
    );
    assert.equal(
      changeVerificationService.analyzeAddedCodeLine(
        "/src/cli/.ts",
        1,
        'import x from "../adapters/foo.js";',
      ).length,
      0,
    );

    const startMs = performance.now();
    assert.equal(pathTextService.extractPathBaseName(`${"/".repeat(50_000)}leaf`), "leaf");
    gitCommitService.parseHumanCommitInput([`ci:${" ".repeat(50_000)}\ndetails`]);
    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp",
          type: "fix",
          subject: `a${".".repeat(50_000)}b`,
        }),
      /exceeds 100 characters/,
    );
    assert.deepEqual(
      changeVerificationService.analyzeAddedCodeLine(
        `${"src/cli/".repeat(10_000)}leaf.js`,
        1,
        'import x from "adapters/foo.js";',
      ),
      [],
    );
    const elapsedMs = performance.now() - startMs;
    assert.ok(elapsedMs < 250, `Expected linear-time execution (< 250ms), got ${elapsedMs}ms`);
  });

  void it("redacts internal errors and stack details in HTTP studio JSON responses", async () => {
    const initialXml = drawioXmlRendererService.renderDrawioXml({
      title: "Studio Security Test",
      layers: [{ id: "domain", label: "Domain", kind: "domain" }],
      nodes: [{ id: "core", label: "Core", layerId: "domain", kind: "domain" }],
      edges: [],
    });
    const fakeRepo = new FailingSaveArchitectureRepository(initialXml);
    const launcher = new HttpArchitectureStudioLauncher(fakeRepo);
    const session = await launcher.launchStudio({
      diagramFilePath: "/tmp/xim-codeql-security.drawio",
      workspaceRoot: "/tmp",
      shouldOpenBrowser: false,
      shouldWaitUntilClosed: false,
    });

    try {
      const badJsonResponse = await fetch(`${session.studioUrl}/api/diagram`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: "{broken",
      });
      assert.equal(badJsonResponse.status, 400);
      const badJsonPayload: unknown = await badJsonResponse.json();
      assert.ok(filesystemPathService.isPlainRecord(badJsonPayload));
      assert.equal(badJsonPayload["error"], "Invalid JSON request body.");

      const badXmlResponse = await fetch(`${session.studioUrl}/api/diagram`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml: "<invalid/>" }),
      });
      assert.equal(badXmlResponse.status, 400);
      const badXmlPayload: unknown = await badXmlResponse.json();
      assert.ok(filesystemPathService.isPlainRecord(badXmlPayload));
      assert.equal(
        badXmlPayload["error"],
        "Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'.",
      );

      fakeRepo.setShouldFailSave(true);

      const failedSaveResponse = await fetch(`${session.studioUrl}/api/diagram`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml: initialXml }),
      });
      assert.equal(failedSaveResponse.status, 500);
      const failedSaveText = await failedSaveResponse.text();
      assert.doesNotMatch(failedSaveText, /EACCES|secret-dir|at /);
      const failedSavePayload: unknown = JSON.parse(failedSaveText);
      assert.ok(filesystemPathService.isPlainRecord(failedSavePayload));
      assert.equal(failedSavePayload["error"], "Failed to save architecture diagram.");

      const failedAppendResponse = await fetch(`${session.studioUrl}/api/nodes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tech: "redis" }),
      });
      assert.equal(failedAppendResponse.status, 500);
      const failedAppendText = await failedAppendResponse.text();
      assert.doesNotMatch(failedAppendText, /EACCES|secret-dir|at /);
      const failedAppendPayload: unknown = JSON.parse(failedAppendText);
      assert.ok(filesystemPathService.isPlainRecord(failedAppendPayload));
      assert.equal(failedAppendPayload["error"], "Failed to update architecture diagram.");
    } finally {
      await session.closeServer();
    }
  });
});
