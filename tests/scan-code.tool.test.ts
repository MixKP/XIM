import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { FilesystemCodeScanner } from "../src/adapters/class/filesystem-code-scanner.js";
import { ScanCommand } from "../src/cli/class/commands/scan-command.js";
import { ScanOptions } from "../src/cli/class/options/scan-options.js";
import { ScanCodeTool } from "../src/mcp/class/tools/scan-code-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

void describe("ScanCodeTool (xim_scan_code) & ScanCommand (xim scan)", () => {
  void it("parses ScanOptions flags, positional target paths, and rejects unknown flags", () => {
    const empty = ScanOptions.fromArgs([]);
    assert.equal(empty.getTargetCwd(), undefined);
    assert.deepEqual(empty.getTargetPaths(), []);
    assert.equal(empty.getShouldIncludeTests(), false);
    assert.equal(empty.getShouldFailOnMedium(), false);

    const populated = ScanOptions.fromArgs([
      "src",
      "scripts",
      "--include-tests",
      "--strict",
      "--cwd",
      "/workspace/app",
    ]);
    assert.equal(populated.getTargetCwd(), "/workspace/app");
    assert.deepEqual(populated.getTargetPaths(), ["src", "scripts"]);
    assert.equal(populated.getShouldIncludeTests(), true);
    assert.equal(populated.getShouldFailOnMedium(), true);

    assert.throws(() => ScanOptions.fromArgs(["--unknown"]), /Unknown option for 'xim scan'/);
  });

  void it("passes Quality Gate with A/A/A ratings on a clean TypeScript project", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-clean-"));
    try {
      await mkdir(path.join(tempDir, "src"), { recursive: true });
      await writeFile(
        path.join(tempDir, "src", "invoice-calculator.ts"),
        [
          "export const calculateInvoiceTotal = (subtotal: number, taxRate: number): number => {",
          "  if (subtotal < 0 || taxRate < 0) {",
          "    throw new RangeError('Amounts must be non-negative.');",
          "  }",
          "  return Number((subtotal * (1 + taxRate)).toFixed(2));",
          "};",
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const report = await scanner.scan({ rootPath: tempDir });
      assert.equal(report.summary.qualityGate, "PASSED");
      assert.equal(report.summary.securityRating, "A");
      assert.equal(report.summary.reliabilityRating, "A");
      assert.equal(report.summary.maintainabilityRating, "A");
      assert.equal(report.findings.length, 0);

      const tool = new ScanCodeTool(scanner);
      const response = await tool.execute({ cwd: tempDir });
      assert.notEqual(response.isError, true);
      assert.match(response.content[0]?.text ?? "", /Quality Gate: PASSED/);

      const command = new ScanCommand(scanner);
      const exitCode = await command.execute(["--cwd", tempDir]);
      assert.equal(exitCode, 0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("detects OWASP Top 10 vulnerabilities across XSS, SQLi, weak crypto, TLS, secrets, and deserialization", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-owasp-"));
    try {
      await mkdir(path.join(tempDir, "src"), { recursive: true });
      const fakeAwsKey = `AKIA${"1234567890ABCDEF"}`;
      await writeFile(
        path.join(tempDir, "src", "insecure-api.ts"),
        [
          'import { createHash } from "node:crypto";',
          `export const awsKey = "${fakeAwsKey}";`,
          'export const corsConfig = { origin: "*", credentials: true };',
          'export const weakDigest = (val: string): string => createHash("md5").update(val).digest("hex");',
          "export const tlsOpts = { rejectUnauthorized: false };",
          "export const runQuery = (id: string): string => `SELECT * FROM users WHERE id = ${id}`;",
          "export const renderHtml = (el: { innerHTML: string }, raw: string): void => { el.innerHTML = raw; };",
          'export const stripScript = (html: string): string => html.replace(/<script\\b[^>]*>/gi, "");',
          `export const runEval = (code: string): unknown => ${"eval"}(code);`,
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "loader.py"),
        [
          "import yaml",
          "import pickle",
          "def load_cfg(raw):",
          "    return yaml.load(raw)",
          "def load_obj(b):",
          "    return pickle.loads(b)",
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const report = await scanner.scan({ rootPath: tempDir });
      const ruleIds = new Set(report.findings.map((finding) => finding.ruleId));

      assert.equal(report.summary.qualityGate, "FAILED");
      assert.equal(report.summary.securityRating, "E");
      assert.equal(ruleIds.has("owasp-a01-permissive-cors"), true);
      assert.equal(ruleIds.has("owasp-a02-hardcoded-secret"), true);
      assert.equal(ruleIds.has("owasp-a02-weak-crypto"), true);
      assert.equal(ruleIds.has("owasp-a02-insecure-tls"), true);
      assert.equal(ruleIds.has("owasp-a03-sql-injection"), true);
      assert.equal(ruleIds.has("owasp-a03-xss-sink"), true);
      assert.equal(ruleIds.has("owasp-a03-incomplete-sanitization"), true);
      assert.equal(ruleIds.has("owasp-a03-code-injection"), true);
      assert.equal(ruleIds.has("owasp-a08-unsafe-deserialization"), true);

      const tool = new ScanCodeTool(scanner);
      const response = await tool.execute({ cwd: tempDir });
      assert.equal(response.isError, true);
      assert.match(response.content[0]?.text ?? "", /Quality Gate: FAILED/);

      const command = new ScanCommand(scanner);
      const exitCode = await command.execute(["--cwd", tempDir]);
      assert.equal(exitCode, 1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("detects Sonar reliability bugs, cognitive complexity, empty catches, nested ternaries, and strict medium gate", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-sonar-"));
    try {
      await mkdir(path.join(tempDir, "src"), { recursive: true });
      await writeFile(
        path.join(tempDir, "src", "buggy-service.ts"),
        [
          "export const checkBuggy = (count: number, flag: boolean): number => {",
          "  if (count === count) {",
          "    return 1;",
          "    const unreachableValue = 2;",
          "  } else if (count === count) {",
          "    return 3;",
          "  }",
          "  try {",
          "    console.log(flag);",
          "  } catch {}",
          "  return flag ? (count > 1 ? 10 : 20) : 30;",
          "};",
          "",
        ].join("\n"),
        "utf8",
      );

      await writeFile(
        path.join(tempDir, "src", "complex-only.ts"),
        [
          "export const classify = (a: number, b: number, c: number, d: number): number => {",
          "  let score = 0;",
          "  if (a > 0) {",
          "    if (b > 0) {",
          "      for (let i = 0; i < c; i += 1) {",
          "        if (i % 2 === 0 && b > 1 || d > 2) {",
          "          if (score > 10) {",
          "            score += i;",
          "          }",
          "        } else if (d < 0) {",
          "          score -= 1;",
          "        } else {",
          "          score += 2;",
          "        }",
          "      }",
          "    }",
          "  }",
          "  return score;",
          "};",
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const buggyReport = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/buggy-service.ts"],
      });
      const buggyRules = new Set(buggyReport.findings.map((finding) => finding.ruleId));

      assert.equal(buggyReport.summary.qualityGate, "FAILED");
      assert.equal(buggyRules.has("sonar-self-comparison"), true);
      assert.equal(buggyRules.has("sonar-unreachable-code"), true);
      assert.equal(buggyRules.has("sonar-duplicate-branch-condition"), true);
      assert.equal(buggyRules.has("sonar-empty-catch"), true);
      assert.equal(buggyRules.has("sonar-nested-ternary"), true);
      assert.equal(buggyRules.has("sonar-debug-statement"), true);

      const defaultComplexReport = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/complex-only.ts"],
      });
      assert.ok(
        defaultComplexReport.findings.some(
          (finding) => finding.ruleId === "sonar-cognitive-complexity",
        ),
      );
      assert.equal(defaultComplexReport.summary.qualityGate, "PASSED");

      const strictComplexReport = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/complex-only.ts"],
        shouldFailOnMedium: true,
      });
      assert.equal(strictComplexReport.summary.qualityGate, "FAILED");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("rejects path traversal targets and skips test files unless shouldIncludeTests is true", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-boundary-"));
    try {
      await mkdir(path.join(tempDir, "tests"), { recursive: true });
      await writeFile(
        path.join(tempDir, "tests", "sample.test.ts"),
        'export const debugLine = (): void => { console.log("test"); };\n',
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const withoutTests = await scanner.scan({ rootPath: tempDir });
      assert.equal(withoutTests.summary.scannedFileCount, 0);

      const withTests = await scanner.scan({ rootPath: tempDir, shouldIncludeTests: true });
      assert.equal(withTests.summary.scannedFileCount, 1);

      await assert.rejects(
        () => scanner.scan({ rootPath: tempDir, targetPaths: ["../outside"] }),
        /escapes workspace root/i,
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("dogfoods xim own src/ directory with PASSED Quality Gate and A Security/Reliability ratings", async () => {
    const scanner = new FilesystemCodeScanner();
    const report = await scanner.scan({ rootPath: PACKAGE_ROOT, targetPaths: ["src"] });

    assert.equal(report.summary.qualityGate, "PASSED");
    assert.equal(report.summary.securityCount, 0);
    assert.equal(report.summary.bugCount, 0);
    assert.equal(report.summary.securityRating, "A");
    assert.equal(report.summary.reliabilityRating, "A");
  });
});
