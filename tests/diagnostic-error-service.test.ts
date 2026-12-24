import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VerifyCommand } from "../src/cli/class/commands/verify-command.js";
import { diagnosticErrorService } from "../src/domain/class/foundation/diagnostic-error-service.js";
import type { ChangeVerifier } from "../src/domain/interface/change-verifier.js";
import type { ProjectScaffolder } from "../src/domain/interface/project-scaffolder.js";
import { ScaffoldProjectTool } from "../src/mcp/class/tools/scaffold-project-tool.js";
import { VerifyChangesTool } from "../src/mcp/class/tools/verify-changes-tool.js";

void describe("DiagnosticErrorService & structured Location/Hint formatting across CLI and MCP", () => {
  void it("classifies errno, CLI options, path traversal, git, diagram XML, scaffold, and fallback errors with exact location and hint", () => {
    const enoentError = Object.assign(new Error("ENOENT: no such file or directory"), {
      code: "ENOENT",
      path: "/missing/xim.config.json",
    });
    const enoentFailure = diagnosticErrorService.classifyFailure("xim doctor", enoentError);
    assert.equal(enoentFailure.code, "path-not-found");
    assert.match(enoentFailure.location, /xim doctor/);
    assert.match(enoentFailure.location, /\/missing\/xim\.config\.json/);
    assert.ok(enoentFailure.hint.length > 0);

    const permError = Object.assign(new Error("permission denied"), { code: "EACCES" });
    assert.equal(
      diagnosticErrorService.classifyFailure("xim check", permError).code,
      "permission-denied",
    );

    const portError = Object.assign(new Error("listen EADDRINUSE"), { code: "EADDRINUSE" });
    assert.equal(
      diagnosticErrorService.classifyFailure("xim arch", portError).code,
      "address-in-use",
    );

    const optionFailure = diagnosticErrorService.classifyFailure(
      "xim check",
      new Error("Unknown option for 'xim check': --bogus"),
    );
    assert.equal(optionFailure.code, "invalid-option");

    const traversalFailure = diagnosticErrorService.classifyFailure(
      "xim_read_architecture",
      new Error("Diagram path must stay within workspace root."),
    );
    assert.equal(traversalFailure.code, "path-traversal-blocked");

    const protectedFailure = diagnosticErrorService.classifyFailure(
      "xim commit",
      new Error("Direct commits to 'main' are blocked."),
    );
    assert.equal(protectedFailure.code, "protected-branch-or-commit");

    const gitRepoFailure = diagnosticErrorService.classifyFailure(
      "xim merge",
      new Error("fatal: not a git repository (or any of the parent directories)"),
    );
    assert.equal(gitRepoFailure.code, "git-repository-error");

    const diagramXmlFailure = diagnosticErrorService.classifyFailure(
      "xim arch",
      new Error("Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'."),
    );
    assert.equal(diagramXmlFailure.code, "invalid-diagram-xml");

    const scaffoldFailure = diagnosticErrorService.classifyFailure(
      "xim_scaffold_project",
      new Error("Unsupported Vite template 'unknown'."),
    );
    assert.equal(scaffoldFailure.code, "scaffold-validation-error");

    const fallbackFailure = diagnosticErrorService.classifyFailure(
      "xim doctor",
      new Error("disk full"),
    );
    assert.equal(fallbackFailure.code, "operation-failed");

    const formatted = diagnosticErrorService.formatFailure(enoentFailure);
    assert.match(formatted, /^Error \[path-not-found\]:/);
    assert.match(formatted, /Location: xim doctor \(\/missing\/xim\.config\.json\)/);
    assert.match(formatted, /Hint:/);
  });

  void it("emits structured Error, Location, and Hint in MCP tools and CLI commands", async (t) => {
    const throwingVerifier: ChangeVerifier = {
      verify: () => Promise.reject(new Error("fatal: not a git repository")),
    };
    const verifyTool = new VerifyChangesTool(throwingVerifier);
    const verifyRes = await verifyTool.execute({ cwd: "/tmp" });
    assert.equal(verifyRes.isError, true);
    const verifyText = verifyRes.content[0]?.text ?? "";
    assert.match(verifyText, /Error \[git-repository-error\]:/);
    assert.match(verifyText, /fatal: not a git repository/);
    assert.match(verifyText, /Location: xim_verify_changes/);
    assert.match(verifyText, /Hint:/);

    const stubScaffolder: ProjectScaffolder = {
      scaffold: () => Promise.reject(new Error("Invalid projectName '../bad'")),
    };
    const scaffoldTool = new ScaffoldProjectTool(stubScaffolder);
    const scaffoldRes = await scaffoldTool.execute({ projectName: "../bad", preset: "ts-clean" });
    assert.equal(scaffoldRes.isError, true);
    const scaffoldText = scaffoldRes.content[0]?.text ?? "";
    assert.match(scaffoldText, /Error \[scaffold-validation-error\]:/);
    assert.match(scaffoldText, /Location: xim_scaffold_project/);
    assert.match(scaffoldText, /Hint:/);

    const verifyCommand = new VerifyCommand(throwingVerifier);
    const capturedStderr: string[] = [];
    t.mock.method(process.stderr, "write", (chunk: string | Uint8Array): boolean => {
      capturedStderr.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
      return true;
    });
    const exitCode = await verifyCommand.execute(["--unknown-opt"]);
    assert.equal(exitCode, 1);
    const stderrOutput = capturedStderr.join("");
    assert.match(stderrOutput, /Error \[invalid-option\]:/);
    assert.match(stderrOutput, /Location: xim check/);
    assert.match(stderrOutput, /Hint:/);
  });
});
