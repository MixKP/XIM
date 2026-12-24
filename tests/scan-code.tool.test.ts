import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { FilesystemCodeScanner } from "../src/adapters/class/scan/filesystem-code-scanner.js";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { ScanCommand } from "../src/cli/class/commands/scan-command.js";
import { ScanOptions } from "../src/cli/class/options/scan-options.js";
import { drawioXmlRendererService } from "../src/domain/class/architecture/drawio-xml-renderer-service.js";
import { RecommendPatternTool } from "../src/mcp/class/tools/recommend-pattern-tool.js";
import { ScanCodeTool } from "../src/mcp/class/tools/scan-code-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

void describe("ScanCodeTool (xim_scan_code) & ScanCommand (xim scan)", () => {
  void it("parses ScanOptions flags, positional target paths, and returns structured failure hints on invalid options", () => {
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

    const parsedFailure = ScanOptions.tryFromArgs(["--bad-flag"]);
    assert.equal(parsedFailure.ok, false);
    if (!parsedFailure.ok) {
      assert.equal(parsedFailure.failure.code, "invalid-option");
      assert.match(parsedFailure.failure.location, /--bad-flag/);
      assert.match(parsedFailure.failure.hint, /--strict|--cwd|xim help scan/);
    }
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
          'export const safeTlsOpts = { minVersion: "TLSv1.3" };',
          "export const safeJwtOpts = { ignoreExpiration: false };",
          'export const makeIceServer = (userId: string, ephemeralTurnToken: string): Record<string, string> => ({ urls: "turns:turn.example.com:5349", username: userId, credential: ephemeralTurnToken });',
          "",
        ].join("\n"),
        "utf8",
      );
      await mkdir(path.join(tempDir, "public"), { recursive: true });
      await writeFile(
        path.join(tempDir, "public", "safe.html"),
        [
          '<script src="https://cdn.example.com/widget.js" integrity="sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC" crossorigin="anonymous"></script>',
          '<script src="/assets/app.js"></script>',
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const outcome = await scanner.scan({ rootPath: tempDir });
      assert.equal(outcome.status, "completed");
      if (outcome.status !== "completed") {
        return;
      }
      assert.equal(outcome.report.summary.qualityGate, "PASSED");
      assert.equal(outcome.report.summary.securityRating, "A");
      assert.equal(outcome.report.summary.reliabilityRating, "A");
      assert.equal(outcome.report.summary.maintainabilityRating, "A");
      assert.equal(outcome.report.findings.length, 0);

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

  void it("detects OWASP Top 10 vulnerabilities with actionable Hint and Code lines", async () => {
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
      const outcome = await scanner.scan({ rootPath: tempDir });
      assert.equal(outcome.status, "completed");
      if (outcome.status !== "completed") {
        return;
      }
      const { report } = outcome;
      const ruleIds = new Set(report.findings.map((finding) => finding.ruleId));

      assert.equal(report.summary.qualityGate, "FAILED");
      assert.equal(report.summary.securityRating, "E");
      assert.equal(ruleIds.has("owasp-01-2025-permissive-cors"), true);
      assert.equal(ruleIds.has("owasp-04-2025-hardcoded-secret"), true);
      assert.equal(ruleIds.has("owasp-04-2025-weak-crypto"), true);
      assert.equal(ruleIds.has("owasp-04-2025-insecure-tls"), true);
      assert.equal(ruleIds.has("owasp-05-2025-sql-injection"), true);
      assert.equal(ruleIds.has("owasp-05-2025-xss-sink"), true);
      assert.equal(ruleIds.has("owasp-05-2025-incomplete-sanitization"), true);
      assert.equal(ruleIds.has("owasp-05-2025-code-injection"), true);
      assert.equal(ruleIds.has("owasp-08-2025-unsafe-deserialization"), true);
      for (const finding of report.findings) {
        assert.ok(finding.hint.trim().length > 0, `Expected hint for ${finding.ruleId}`);
        if (finding.owaspCategory !== undefined) {
          assert.match(finding.owaspCategory, /^owasp-\d{2}-2025 \| A\d{2}:2025-/);
        }
      }

      const tool = new ScanCodeTool(scanner);
      const response = await tool.execute({ cwd: tempDir });
      const text = response.content[0]?.text ?? "";
      assert.equal(response.isError, true);
      assert.match(text, /Quality Gate: FAILED/);
      assert.match(text, /Hint:/);
      assert.match(text, /Code:/);

      const command = new ScanCommand(scanner);
      const exitCode = await command.execute(["--cwd", tempDir]);
      assert.equal(exitCode, 1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("detects Sonar bugs, ignored catch error parameters, cognitive complexity, and strict medium gate", async () => {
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
          "  try {",
          "    return flag ? (count > 1 ? 10 : 20) : 30;",
          "  } catch (err) {",
          "    return -1;",
          "  }",
          "};",
          "export const properCatch = (fn: () => number): number => {",
          "  try {",
          "    return fn();",
          "  } catch (err) {",
          "    throw new Error('Failed operation', { cause: err });",
          "  }",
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
      const buggyOutcome = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/buggy-service.ts"],
      });
      assert.equal(buggyOutcome.status, "completed");
      if (buggyOutcome.status !== "completed") {
        return;
      }
      const buggyRules = new Set(buggyOutcome.report.findings.map((finding) => finding.ruleId));

      assert.equal(buggyOutcome.report.summary.qualityGate, "FAILED");
      assert.equal(buggyRules.has("sonar-self-comparison"), true);
      assert.equal(buggyRules.has("sonar-unreachable-code"), true);
      assert.equal(buggyRules.has("sonar-duplicate-branch-condition"), true);
      assert.equal(buggyRules.has("sonar-empty-catch"), true);
      assert.equal(buggyRules.has("sonar-ignored-catch-error"), true);
      assert.equal(buggyRules.has("sonar-nested-ternary"), true);
      assert.equal(buggyRules.has("sonar-debug-statement"), true);

      const ignoredCatchFindings = buggyOutcome.report.findings.filter(
        (finding) => finding.ruleId === "sonar-ignored-catch-error",
      );
      assert.equal(ignoredCatchFindings.length, 1);
      assert.equal(ignoredCatchFindings[0]?.lineNumber, 13);

      const defaultComplexOutcome = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/complex-only.ts"],
      });
      assert.equal(defaultComplexOutcome.status, "completed");
      if (defaultComplexOutcome.status !== "completed") {
        return;
      }
      assert.ok(
        defaultComplexOutcome.report.findings.some(
          (finding) => finding.ruleId === "sonar-cognitive-complexity",
        ),
      );
      assert.equal(defaultComplexOutcome.report.summary.qualityGate, "PASSED");

      const strictComplexOutcome = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/complex-only.ts"],
        shouldFailOnMedium: true,
      });
      assert.equal(strictComplexOutcome.status, "completed");
      if (strictComplexOutcome.status === "completed") {
        assert.equal(strictComplexOutcome.report.summary.qualityGate, "FAILED");
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("returns structured failure codes, exact locations, and actionable hints instead of throwing unknown errors", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-boundary-"));
    try {
      await mkdir(path.join(tempDir, "tests"), { recursive: true });
      const sampleTestFile = path.join(tempDir, "tests", "sample.test.ts");
      await writeFile(
        sampleTestFile,
        'export const debugLine = (): void => { console.log("test"); };\n',
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const withoutTests = await scanner.scan({ rootPath: tempDir });
      assert.equal(withoutTests.status, "completed");
      if (withoutTests.status === "completed") {
        assert.equal(withoutTests.report.summary.scannedFileCount, 0);
      }

      const withTests = await scanner.scan({ rootPath: tempDir, shouldIncludeTests: true });
      assert.equal(withTests.status, "completed");
      if (withTests.status === "completed") {
        assert.equal(withTests.report.summary.scannedFileCount, 1);
      }

      const traversalOutcome = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["../outside"],
      });
      assert.equal(traversalOutcome.status, "failed");
      if (traversalOutcome.status === "failed") {
        assert.equal(traversalOutcome.code, "target-escapes-root");
        assert.match(traversalOutcome.location, /\.\.\/outside/);
        assert.match(traversalOutcome.hint, /relative path/i);
      }

      const missingTargetOutcome = await scanner.scan({
        rootPath: tempDir,
        targetPaths: ["src/does-not-exist.ts"],
      });
      assert.equal(missingTargetOutcome.status, "failed");
      if (missingTargetOutcome.status === "failed") {
        assert.equal(missingTargetOutcome.code, "target-not-found");
        assert.match(missingTargetOutcome.location, /does-not-exist\.ts/);
        assert.match(missingTargetOutcome.hint, /Verify|relative/i);
      }

      const fileAsRootOutcome = await scanner.scan({ rootPath: sampleTestFile });
      assert.equal(fileAsRootOutcome.status, "failed");
      if (fileAsRootOutcome.status === "failed") {
        assert.equal(fileAsRootOutcome.code, "root-not-directory");
        assert.match(fileAsRootOutcome.hint, /directory/i);
      }

      const tool = new ScanCodeTool(scanner);
      const missingRootResponse = await tool.execute({
        cwd: path.join(tempDir, "no-such-workspace"),
      });
      const text = missingRootResponse.content[0]?.text ?? "";
      assert.equal(missingRootResponse.isError, true);
      assert.match(text, /Scan Failed \[root-not-found\]/);
      assert.match(text, /Location:/);
      assert.match(text, /Reason:/);
      assert.match(text, /Hint:/);

      const command = new ScanCommand(scanner);
      const badFlagExit = await command.execute(["--bad-flag"]);
      assert.equal(badFlagExit, 1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("detects all OWASP Top 10:2025 categories including A03 Supply Chain, A06 Design, A09 Logging, and A10 Exceptional Conditions", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-appsec-"));
    try {
      await mkdir(path.join(tempDir, "src"), { recursive: true });
      await mkdir(path.join(tempDir, ".github", "workflows"), { recursive: true });
      await writeFile(
        path.join(tempDir, "src", "web-handler.ts"),
        [
          'import { createCipheriv } from "node:crypto";',
          'import { readFileSync } from "node:fs";',
          "export const handleRedirect = (req: { query: { next: string } }, res: { redirect: (u: string) => void }): void => { res.redirect(req.query.next); };",
          "export const readDoc = (req: { params: { file: string } }): string => readFileSync(req.params.file, 'utf8');",
          "export const makeSessionToken = (): string => { const sessionToken = Math.random().toString(36); return sessionToken; };",
          'export const oldEncrypt = (key: Buffer, iv: Buffer): unknown => createCipheriv("des-ede3-cbc", key, iv);',
          'export const cookieOpts = { httpOnly: false, secure: false, sameSite: "none" };',
          'export const uploadOpts = { dest: "public/uploads" };',
          'export const jwtOpts = { algorithms: ["none"] };',
          'export const mergeUnsafe = (target: Record<string, unknown>, val: unknown): void => { target["__proto__"] = val; };',
          "export const proxyUrl = (req: { query: { url: string } }): Promise<Response> => fetch(req.query.url);",
          'export const logLeak = (password: string): void => { console.info("login", password); };',
          "export const failOpenAuth = (fn: () => boolean): boolean => { try { return fn(); } catch { return true; } };",
          "export const leakStack = (res: { json: (v: unknown) => void }, err: Error): void => { res.json({ trace: err.stack }); };",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "xml-parser.py"),
        ["from lxml import etree", "parser = etree.XMLParser(resolve_entities=True)", ""].join(
          "\n",
        ),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "install.sh"),
        "#!/usr/bin/env bash\ncurl -fsSL https://example.com/setup.sh | bash\n",
        "utf8",
      );
      await writeFile(
        path.join(tempDir, ".github", "workflows", "deploy.yml"),
        [
          "permissions: write-all",
          "jobs:",
          "  deploy:",
          "    steps:",
          "      - uses: actions/checkout@main",
          '      - run: echo "${{ github.event.pull_request.title }}"',
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "Dockerfile"),
        ["FROM node:latest", "ADD https://example.com/agent.tar.gz /app/", "USER root", ""].join(
          "\n",
        ),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "k8s-pod.yaml"),
        [
          "spec:",
          "  hostNetwork: true",
          "  containers:",
          "    - securityContext:",
          "        privileged: true",
          "      volumeMounts:",
          "        - mountPath: /var/run/docker.sock",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "package.json"),
        '{\n  "name": "demo",\n  "dependencies": {\n    "left-pad": "latest"\n  }\n}\n',
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "client-api.ts"),
        [
          "export const graphqlCfg = { introspection: true, graphiql: true };",
          'export const saveAuth = (jwt: string): void => { localStorage.setItem("accessToken", jwt); };',
          'export const openStream = (): WebSocket => new WebSocket("ws://stream.example.com/live");',
          "export const cspHeader = \"default-src 'self'; script-src 'self' 'unsafe-inline'\";",
          'export const oauthUrl = "https://idp.example.com/authorize?response_type=token&client_id=web";',
          'export const mongoFilter = (expr: string): Record<string, string> => ({ "$where": expr });',
          "export const weakJwtVerify = { ignoreExpiration: true };",
          'export const legacyTls = { minVersion: "TLSv1.1" };',
          'export const internalTurn = { urls: "turn:10.0.0.15:3478" };',
          "",
        ].join("\n"),
        "utf8",
      );
      await mkdir(path.join(tempDir, "public"), { recursive: true });
      await writeFile(
        path.join(tempDir, "public", "embed.html"),
        [
          '<script>window.parent.postMessage({ secret: "1" }, "*");</script>',
          '<script src="https://cdn.example.com/widget.js"></script>',
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const outcome = await scanner.scan({ rootPath: tempDir });
      assert.equal(outcome.status, "completed");
      if (outcome.status !== "completed") {
        return;
      }
      const ruleIds = new Set(outcome.report.findings.map((finding) => finding.ruleId));
      assert.equal(outcome.report.summary.qualityGate, "FAILED");
      assert.equal(ruleIds.has("owasp-01-2025-open-redirect"), true);
      assert.equal(ruleIds.has("owasp-01-2025-path-traversal-sink"), true);
      assert.equal(ruleIds.has("owasp-01-2025-ssrf-sink"), true);
      assert.equal(ruleIds.has("owasp-01-2025-wildcard-postmessage"), true);
      assert.equal(ruleIds.has("owasp-01-2025-webrtc-turn-exposure"), true);
      assert.equal(ruleIds.has("owasp-02-2025-insecure-cookie"), true);
      assert.equal(ruleIds.has("owasp-02-2025-xxe-external-entities"), true);
      assert.equal(ruleIds.has("owasp-02-2025-container-root-or-privileged"), true);
      assert.equal(ruleIds.has("owasp-02-2025-ci-excessive-permissions"), true);
      assert.equal(ruleIds.has("owasp-02-2025-graphql-introspection-enabled"), true);
      assert.equal(ruleIds.has("owasp-02-2025-csp-unsafe-script"), true);
      assert.equal(ruleIds.has("owasp-02-2025-docker-socket-or-host-namespace"), true);
      assert.equal(ruleIds.has("owasp-03-2025-remote-script-pipe"), true);
      assert.equal(ruleIds.has("owasp-03-2025-unpinned-supply-chain"), true);
      assert.equal(ruleIds.has("owasp-03-2025-unpinned-container-image"), true);
      assert.equal(ruleIds.has("owasp-04-2025-insecure-randomness"), true);
      assert.equal(ruleIds.has("owasp-04-2025-weak-cipher"), true);
      assert.equal(ruleIds.has("owasp-04-2025-cleartext-websocket"), true);
      assert.equal(ruleIds.has("owasp-04-2025-deprecated-tls-version"), true);
      assert.equal(ruleIds.has("owasp-05-2025-ci-expression-injection"), true);
      assert.equal(ruleIds.has("owasp-05-2025-nosql-where-injection"), true);
      assert.equal(ruleIds.has("owasp-06-2025-insecure-design-control"), true);
      assert.equal(ruleIds.has("owasp-07-2025-jwt-none-or-unverified"), true);
      assert.equal(ruleIds.has("owasp-07-2025-browser-storage-secret"), true);
      assert.equal(ruleIds.has("owasp-07-2025-oauth-implicit-grant"), true);
      assert.equal(ruleIds.has("owasp-07-2025-jwt-expiration-ignored"), true);
      assert.equal(ruleIds.has("owasp-08-2025-prototype-pollution"), true);
      assert.equal(ruleIds.has("owasp-08-2025-missing-subresource-integrity"), true);
      assert.equal(ruleIds.has("owasp-09-2025-sensitive-data-logged"), true);
      assert.equal(ruleIds.has("owasp-10-2025-mishandled-exception"), true);
      for (const finding of outcome.report.findings) {
        assert.ok(finding.hint.trim().length > 0);
        assert.ok((finding.codeSnippet ?? "").trim().length > 0);
        if (finding.owaspCategory !== undefined) {
          assert.match(finding.owaspCategory, /^owasp-\d{2}-2025 \| A\d{2}:2025-/);
        }
      }
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("recommends defensive cybersecurity-and-appsec playbook rules for session hijacking, CSRF, SSRF, and OWASP Top 10:2025", async () => {
    const repository = new MarkdownKnowledgeRepository([path.join(PACKAGE_ROOT, "knowledge")]);
    const tool = new RecommendPatternTool(repository, new ManifestProjectStackDetector());

    const sessionRes = await tool.execute({
      taskOrSmell: "session hijacking cookie httponly samesite csrf token fixation",
    });
    assert.match(sessionRes.content[0]?.text ?? "", /`cybersecurity-and-appsec`/);

    const ssrfRes = await tool.execute({
      taskOrSmell: "ssrf cloud metadata 169.254.169.254 xxe prototype pollution",
    });
    assert.match(ssrfRes.content[0]?.text ?? "", /`cybersecurity-and-appsec`/);

    const threatRes = await tool.execute({
      taskOrSmell:
        "owasp top 10 2025 supply chain failures mishandling exceptional conditions fail open",
    });
    assert.match(threatRes.content[0]?.text ?? "", /`cybersecurity-and-appsec`/);

    const supplyChainRes = await tool.execute({
      taskOrSmell: "owasp-03-2025 software supply chain unpinned action curl pipe bash",
    });
    assert.match(supplyChainRes.content[0]?.text ?? "", /`owasp-03-2025`/);

    const exceptionalRes = await tool.execute({
      taskOrSmell: "owasp-10-2025 mishandling exceptional conditions fail open catch stack trace",
    });
    assert.match(exceptionalRes.content[0]?.text ?? "", /`owasp-10-2025`/);

    const devSecOpsRes = await tool.execute({
      taskOrSmell: "devsecops pipeline pre-commit secret scanning sast dast sca sbom",
    });
    assert.match(devSecOpsRes.content[0]?.text ?? "", /`owasp-devsecops-guideline`/);

    const legacy2021ComponentsRes = await tool.execute({
      taskOrSmell: "a06:2021 vulnerable and outdated components cwe-1104",
    });
    assert.match(legacy2021ComponentsRes.content[0]?.text ?? "", /`owasp-06-2021`/);

    const legacy2021SsrfRes = await tool.execute({
      taskOrSmell: "a10:2021 server side request forgery ssrf cwe-918",
    });
    assert.match(legacy2021SsrfRes.content[0]?.text ?? "", /`owasp-10-2021`/);

    const unversionedAccessRes = await tool.execute({
      taskOrSmell: "broken access control bola idor permissive wildcard cors",
    });
    const unversionedAccessText = unversionedAccessRes.content[0]?.text ?? "";
    assert.match(unversionedAccessText, /`owasp-01-2025`/);
    assert.equal(unversionedAccessText.includes("`owasp-01-2021`"), false);

    const wstgRes = await tool.execute({
      taskOrSmell: "wstg web security testing guide wstg-clnt postmessage wstg-apit graphql",
    });
    assert.match(wstgRes.content[0]?.text ?? "", /`owasp-wstg-testing-guide`/);

    const promptInjectionRes = await tool.execute({
      taskOrSmell: "llm prompt injection ai agent memory poisoning denial of wallet",
    });
    assert.match(promptInjectionRes.content[0]?.text ?? "", /`owasp-cheat-sheet-series`/);

    const oauthPkceRes = await tool.execute({
      taskOrSmell: "oauth2 pkce implicit grant response_type token",
    });
    assert.match(oauthPkceRes.content[0]?.text ?? "", /`owasp-cheat-sheet-series`/);

    const asvsLevelsRes = await tool.execute({
      taskOrSmell: "owasp asvs 5.0 l1 l2 l3 verification standard v3 subresource integrity",
    });
    assert.match(asvsLevelsRes.content[0]?.text ?? "", /`owasp-asvs-verification-standard`/);

    const asvsWebRtcRes = await tool.execute({
      taskOrSmell: "asvs v9 self-contained tokens ignoreExpiration v17 webrtc turn srtp dtls",
    });
    assert.match(asvsWebRtcRes.content[0]?.text ?? "", /`owasp-asvs-verification-standard`/);

    const isc2Res = await tool.execute({
      taskOrSmell: "isc2 cpted mantrap bcp drp rto rpo 3-2-1 backup",
    });
    assert.match(isc2Res.content[0]?.text ?? "", /`isc2-cybersecurity-fundamentals`/);

    const thaiLawRes = await tool.execute({
      taskOrSmell: "thai pdpa 72 hour breach ncsa cii computer crime act 90 day traffic log",
    });
    assert.match(thaiLawRes.content[0]?.text ?? "", /`thai-cybersecurity-and-pdpa-compliance`/);
  });

  void it("dogfoods xim own src/ directory with PASSED Quality Gate and A Security/Reliability ratings", async () => {
    const scanner = new FilesystemCodeScanner();
    const outcome = await scanner.scan({ rootPath: PACKAGE_ROOT, targetPaths: ["src"] });
    assert.equal(outcome.status, "completed");
    if (outcome.status !== "completed") {
      return;
    }

    assert.equal(outcome.report.summary.qualityGate, "PASSED");
    assert.equal(outcome.report.summary.securityCount, 0);
    assert.equal(outcome.report.summary.bugCount, 0);
    assert.equal(outcome.report.summary.securityRating, "A");
    assert.equal(outcome.report.summary.reliabilityRating, "A");
  });

  void it("passes strict self-scan on xim repository with zero security, bug, architecture, or code-smell findings", async () => {
    const scanner = new FilesystemCodeScanner();
    const outcome = await scanner.scan({
      rootPath: PACKAGE_ROOT,
      shouldIncludeTests: false,
      shouldFailOnMedium: true,
    });
    assert.equal(outcome.status, "completed");
    if (outcome.status !== "completed") {
      return;
    }

    assert.equal(outcome.report.summary.qualityGate, "PASSED");
    assert.equal(outcome.report.summary.securityCount, 0);
    assert.equal(outcome.report.summary.bugCount, 0);
    assert.equal(outcome.report.summary.codeSmellCount, 0);
    assert.equal(outcome.report.summary.architectureCount, 0);
    assert.equal(outcome.report.findings.length, 0);
  });

  void it("detects UI Styling Standard and WCAG A11y anti-slop smells in TSX and CSS while allowing semantic token files", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-scan-ui-slop-"));
    try {
      await mkdir(path.join(tempDir, "src"), { recursive: true });
      await writeFile(
        path.join(tempDir, "src", "tokens.css"),
        [":root {", "  --ds-surface: #0f172a;", "  --ds-accent: #2563eb;", "}", ""].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "sloppy-card.tsx"),
        [
          "export const SloppyCard = (handleSave: () => void): unknown => (",
          '  <section style={{ color: "#ff0055" }}>',
          '    <img src="/hero.png" />',
          "    <div onClick={handleSave}>Save</div>",
          "  </section>",
          ");",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "sloppy-card.css"),
        [
          ".card-btn:focus {",
          "  outline: none;",
          "}",
          ".card-wrap {",
          "  padding: 12px !important;",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "clean-card.tsx"),
        [
          "export const CleanCard = (handleSave: () => void): unknown => (",
          '  <section className="card">',
          '    <img src="/hero.png" alt="Product hero" />',
          '    <button type="button" onClick={handleSave}>Save</button>',
          "  </section>",
          ");",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempDir, "src", "clean-card.css"),
        [
          ".card {",
          "  background: var(--ds-surface);",
          "}",
          ".card button:focus-visible {",
          "  outline: 2px solid var(--ds-accent);",
          "}",
          "@media (prefers-reduced-motion: reduce) {",
          "  * {",
          "    transition-duration: 0.01ms !important;",
          "  }",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const outcome = await scanner.scan({ rootPath: tempDir, shouldFailOnMedium: true });
      assert.equal(outcome.status, "completed");
      if (outcome.status !== "completed") {
        return;
      }

      const ruleIds = new Set(outcome.report.findings.map((finding) => finding.ruleId));
      assert.equal(ruleIds.has("ui-missing-img-alt"), true);
      assert.equal(ruleIds.has("ui-clickable-non-interactive-element"), true);
      assert.equal(ruleIds.has("ui-hardcoded-hex-color"), true);
      assert.equal(ruleIds.has("ui-focus-outline-removed"), true);
      assert.equal(ruleIds.has("ui-important-style-override"), true);

      assert.equal(
        outcome.report.findings.some((finding) => finding.filePath.endsWith("tokens.css")),
        false,
        "Token definition files must be allowed to declare raw palette hex values",
      );
      assert.equal(
        outcome.report.findings.some((finding) => finding.filePath.includes("clean-card")),
        false,
        "Clean semantic UI components and prefers-reduced-motion overrides must have 0 findings",
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("computes Trustworthy AI score (0-100) and detects phantom empty interfaces, prompt secret/PII leaks, unverified LLM output sinks, and opaque catch errors", async () => {
    const cleanDir = await mkdtemp(path.join(os.tmpdir(), "xim-trust-clean-"));
    const riskyDir = await mkdtemp(path.join(os.tmpdir(), "xim-trust-risky-"));
    try {
      await mkdir(path.join(cleanDir, "src"), { recursive: true });
      await writeFile(
        path.join(cleanDir, "src", "clean-ai.ts"),
        [
          "export const formatSafePrompt = (topic: string): string => {",
          "  return `Summarize engineering topic: ${topic}`;",
          "};",
          "",
        ].join("\n"),
        "utf8",
      );

      const scanner = new FilesystemCodeScanner();
      const cleanOutcome = await scanner.scan({ rootPath: cleanDir, shouldFailOnMedium: true });
      assert.equal(cleanOutcome.status, "completed");
      if (cleanOutcome.status !== "completed") {
        return;
      }
      assert.equal(cleanOutcome.report.summary.trustScore, 100);
      assert.equal(cleanOutcome.report.summary.trustVerdict, "TRUSTED");
      const cleanTool = new ScanCodeTool(scanner);
      const cleanToolResp = await cleanTool.execute({ cwd: cleanDir });
      assert.match(cleanToolResp.content[0]?.text ?? "", /Trustworthy AI: 100\/100 \(TRUSTED\)/);

      await mkdir(path.join(riskyDir, "src"), { recursive: true });
      await writeFile(
        path.join(riskyDir, "src", "risky-ai.ts"),
        [
          "export interface BaseA { run(): void; }",
          "export interface BaseB { stop(): void; }",
          "export interface EmptyCompositeGateway extends BaseA, BaseB {}",
          "export const buildPrompt = (apiKey: string, ssn: string): string => {",
          "  const systemPrompt = `Key=${apiKey} SSN=${ssn}`;",
          "  return systemPrompt;",
          "};",
          "export const runAgent = (execSync: (cmd: string) => void, llmOutput: string): void => {",
          "  execSync(llmOutput);",
          "};",
          "export const askModel = (fn: () => string): string => {",
          "  try {",
          "    return fn();",
          "  } catch (err) {",
          '    return "Something went wrong";',
          "  }",
          "};",
          "",
        ].join("\n"),
        "utf8",
      );

      const riskyOutcome = await scanner.scan({ rootPath: riskyDir, shouldFailOnMedium: true });
      assert.equal(riskyOutcome.status, "completed");
      if (riskyOutcome.status !== "completed") {
        return;
      }
      const ruleIds = new Set(riskyOutcome.report.findings.map((finding) => finding.ruleId));
      assert.equal(ruleIds.has("trustworthy-ai-phantom-empty-interface"), true);
      assert.equal(ruleIds.has("trustworthy-ai-prompt-secret-or-pii-leak"), true);
      assert.equal(ruleIds.has("trustworthy-ai-unverified-model-output-sink"), true);
      assert.equal(ruleIds.has("trustworthy-ai-opaque-error-swallow"), true);
      assert.ok(riskyOutcome.report.summary.trustScore < 65);
      assert.equal(riskyOutcome.report.summary.trustVerdict, "UNTRUSTED");

      const riskyToolResp = await cleanTool.execute({ cwd: riskyDir });
      assert.match(riskyToolResp.content[0]?.text ?? "", /Trustworthy AI: \d+\/100 \(UNTRUSTED\)/);
    } finally {
      await rm(cleanDir, { recursive: true, force: true });
      await rm(riskyDir, { recursive: true, force: true });
    }
  });

  void it("detects overlapping and crossing UML connector edges in .drawio files via uml-overlapping-edges while passing clean orthogonal UML diagrams", async () => {
    const badDir = await mkdtemp(path.join(os.tmpdir(), "xim-uml-overlap-bad-"));
    const cleanDir = await mkdtemp(path.join(os.tmpdir(), "xim-uml-overlap-clean-"));
    try {
      await mkdir(path.join(badDir, "docs"), { recursive: true });
      const badDrawioXml = [
        '<mxfile host="xim" modified="2026-01-01T00:00:00.000Z" agent="xim" version="24.0.0">',
        '  <diagram id="uml-bad" name="UML Class: Bad">',
        '    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" page="1" pageScale="1" pageWidth="960" pageHeight="600">',
        "      <root>",
        '        <mxCell id="0" />',
        '        <mxCell id="1" parent="0" />',
        '        <mxCell id="cls-a" value="Alpha" style="swimlane;fillColor=#FDE68A;ximUml=class;" vertex="1" parent="1"><mxGeometry x="20" y="70" width="80" height="60" as="geometry" /></mxCell>',
        '        <mxCell id="cls-b" value="Beta" style="swimlane;fillColor=#BAE6FD;ximUml=class;" vertex="1" parent="1"><mxGeometry x="400" y="70" width="80" height="60" as="geometry" /></mxCell>',
        '        <mxCell id="cls-c" value="Gamma" style="swimlane;fillColor=#A7F3D0;ximUml=class;" vertex="1" parent="1"><mxGeometry x="210" y="0" width="80" height="40" as="geometry" /></mxCell>',
        '        <mxCell id="cls-d" value="Delta" style="swimlane;fillColor=#DDD6FE;ximUml=class;" vertex="1" parent="1"><mxGeometry x="210" y="220" width="80" height="40" as="geometry" /></mxCell>',
        '        <mxCell id="edge-cross-h" value="" style="edgeStyle=orthogonalEdgeStyle;exitX=1;exitY=0.5;entryX=0;entryY=0.5;" edge="1" parent="1" source="cls-a" target="cls-b"><mxGeometry relative="1" as="geometry" /></mxCell>',
        '        <mxCell id="edge-cross-v" value="" style="edgeStyle=orthogonalEdgeStyle;exitX=0.5;exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="cls-c" target="cls-d"><mxGeometry relative="1" as="geometry" /></mxCell>',
        '        <mxCell id="edge-col-1" value="" style="edgeStyle=orthogonalEdgeStyle;exitX=1;exitY=0.5;entryX=0;entryY=0.5;" edge="1" parent="1" source="cls-a" target="cls-b"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="100" y="260" /><mxPoint x="360" y="260" /></Array></mxGeometry></mxCell>',
        '        <mxCell id="edge-col-2" value="" style="edgeStyle=orthogonalEdgeStyle;exitX=1;exitY=0.5;entryX=0;entryY=0.5;" edge="1" parent="1" source="cls-a" target="cls-b"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="180" y="260" /><mxPoint x="420" y="260" /></Array></mxGeometry></mxCell>',
        "      </root>",
        "    </mxGraphModel>",
        "  </diagram>",
        "</mxfile>",
        "",
      ].join("\n");
      await writeFile(path.join(badDir, "docs", "architecture.drawio"), badDrawioXml, "utf8");

      const scanner = new FilesystemCodeScanner();
      const badOutcome = await scanner.scan({ rootPath: badDir, shouldFailOnMedium: true });
      assert.equal(badOutcome.status, "completed");
      if (badOutcome.status !== "completed") {
        return;
      }
      assert.equal(badOutcome.report.summary.qualityGate, "FAILED");
      assert.ok(badOutcome.report.summary.architectureCount >= 2);
      assert.ok(badOutcome.report.summary.trustScore < 100);
      assert.equal(
        badOutcome.report.findings.every(
          (finding) =>
            finding.ruleId === "uml-overlapping-edges" &&
            finding.category === "architecture" &&
            finding.severity === "medium",
        ),
        true,
        "Expected only uml-overlapping-edges architecture findings on .drawio XML without false-positive UI/code smells",
      );

      await mkdir(path.join(cleanDir, "docs"), { recursive: true });
      const cleanDrawioXml = drawioXmlRendererService.renderDrawioXml({
        title: "Clean UML Workspace",
        layers: [{ id: "domain", label: "Domain", kind: "domain" }],
        nodes: [{ id: "core", label: "Order Core", layerId: "domain", kind: "domain" }],
        edges: [],
        umlPages: [
          {
            diagramKind: "uml-class",
            id: "clean-uml",
            title: "UML Class: Clean",
            classes: [
              {
                id: "repo",
                name: "OrderRepository",
                stereotype: "interface",
                methods: ["+ save(id: string): Promise<void>"],
              },
              {
                id: "pg-repo",
                name: "PostgresOrderRepository",
                stereotype: "class",
                methods: ["+ save(id: string): Promise<void>"],
              },
              {
                id: "svc",
                name: "OrderService",
                stereotype: "service",
                methods: ["+ create(): Promise<void>"],
              },
            ],
            relations: [
              { from: "pg-repo", to: "repo", kind: "implements" },
              { from: "svc", to: "repo", kind: "dependency" },
            ],
          },
        ],
      });
      await writeFile(path.join(cleanDir, "docs", "architecture.drawio"), cleanDrawioXml, "utf8");

      const cleanOutcome = await scanner.scan({ rootPath: cleanDir, shouldFailOnMedium: true });
      assert.equal(cleanOutcome.status, "completed");
      if (cleanOutcome.status !== "completed") {
        return;
      }
      assert.equal(cleanOutcome.report.summary.qualityGate, "PASSED");
      assert.equal(cleanOutcome.report.findings.length, 0);
      assert.equal(cleanOutcome.report.summary.trustScore, 100);
    } finally {
      await rm(badDir, { recursive: true, force: true });
      await rm(cleanDir, { recursive: true, force: true });
    }
  });
});
