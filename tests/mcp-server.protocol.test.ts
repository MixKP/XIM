import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { HttpArchitectureStudioLauncher } from "../src/adapters/class/architecture/http-architecture-studio-launcher.js";
import { WorkspaceArchitectureRepository } from "../src/adapters/repository/workspace-architecture-repository.js";
import { GitCliGateway } from "../src/adapters/class/git/git-cli-gateway.js";
import { GitDiffVerifier } from "../src/adapters/class/git/git-diff-verifier.js";
import { FilesystemCodeScanner } from "../src/adapters/class/scan/filesystem-code-scanner.js";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { CliProjectScaffolder } from "../src/adapters/class/workspace/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "../src/adapters/class/workspace/scaffold-preset-registry.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import type { XimConfig } from "../src/domain/model/setup-config.js";
import { XIM_VERSION } from "../src/domain/model/version.js";
import { CreateCommitTool } from "../src/mcp/class/tools/create-commit-tool.js";
import { DesignArchitectureTool } from "../src/mcp/class/tools/design-architecture-tool.js";
import { DoctorTool } from "../src/mcp/class/tools/doctor-tool.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";
import { ListKnowledgeTool } from "../src/mcp/class/tools/list-knowledge-tool.js";
import { MergeBranchTool } from "../src/mcp/class/tools/merge-branch-tool.js";
import { PrepareWorktreeTool } from "../src/mcp/class/tools/prepare-worktree-tool.js";
import { ReadArchitectureTool } from "../src/mcp/class/tools/read-architecture-tool.js";
import { RecommendPatternTool } from "../src/mcp/class/tools/recommend-pattern-tool.js";
import { ScaffoldProjectTool } from "../src/mcp/class/tools/scaffold-project-tool.js";
import { ScanCodeTool } from "../src/mcp/class/tools/scan-code-tool.js";
import { VerifyChangesTool } from "../src/mcp/class/tools/verify-changes-tool.js";
import { ximMcpServerService } from "../src/mcp/class/xim-mcp-server.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const execFileAsync = promisify(execFile);

const EXPECTED_TOOL_ANNOTATIONS: Readonly<
  Record<
    string,
    {
      readonly readOnlyHint: boolean;
      readonly destructiveHint: boolean;
      readonly idempotentHint: boolean;
      readonly openWorldHint: boolean;
    }
  >
> = {
  xim_list_knowledge: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_get_knowledge: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_recommend_pattern: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_doctor: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_verify_changes: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_scan_code: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_read_architecture: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_design_architecture: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_prepare_worktree: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  xim_create_commit: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  xim_merge_branch: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  xim_scaffold_project: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
};

function compareSemverAtLeast(
  actual: string,
  minMajor: number,
  minMinor: number,
  minPatch: number,
): boolean {
  const parts = actual.split(".").map((part) => Number.parseInt(part, 10));
  const major = parts[0] ?? 0;
  const minor = parts[1] ?? 0;
  const patch = parts[2] ?? 0;
  if (major !== minMajor) {
    return major > minMajor;
  }
  if (minor !== minMinor) {
    return minor > minMinor;
  }
  return patch >= minPatch;
}

function extractFirstTextContent(content: unknown): string {
  if (!Array.isArray(content)) {
    return "";
  }
  const firstItem: unknown = content[0];
  if (filesystemPathService.isPlainRecord(firstItem) && typeof firstItem["text"] === "string") {
    return firstItem["text"];
  }
  return "";
}

void describe("xim MCP server protocol integration (InMemoryTransport)", () => {
  void it("exposes annotated tools, playbook resources, workflow prompts, and matches package.json version", async () => {
    const rawPackageJson = await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8");
    const parsedPackageJson: unknown = JSON.parse(rawPackageJson);
    assert.ok(filesystemPathService.isPlainRecord(parsedPackageJson));
    assert.equal(parsedPackageJson["version"], XIM_VERSION);

    const configLoader = new JsonConfigLoader(PACKAGE_ROOT);
    const config = JsonConfigLoader.createDefaultConfig(PACKAGE_ROOT);
    const createRepo = (loadedConfig: XimConfig): MarkdownKnowledgeRepository =>
      new MarkdownKnowledgeRepository(
        loadedConfig.knowledgeDirs,
        loadedConfig.antiSlop.corePlaybooks,
      );
    const repository = createRepo(config);
    const stackDetector = new ManifestProjectStackDetector();
    const gitGateway = new GitCliGateway(config.gitWorkflow);
    const changeVerifier = new GitDiffVerifier();
    const architectureRepository = new WorkspaceArchitectureRepository();
    const architectureStudio = new HttpArchitectureStudioLauncher(architectureRepository);
    const scaffolder = new CliProjectScaffolder(
      config.gitWorkflow,
      ScaffoldPresetRegistry.createDefault(),
    );

    const tools = [
      new ListKnowledgeTool(repository),
      new GetKnowledgeTool(repository),
      new RecommendPatternTool(repository, stackDetector),
      new DoctorTool(configLoader, createRepo, stackDetector),
      new VerifyChangesTool(changeVerifier),
      new ScanCodeTool(new FilesystemCodeScanner()),
      new ReadArchitectureTool(architectureRepository),
      new DesignArchitectureTool(architectureRepository, architectureStudio),
      new CreateCommitTool(gitGateway, changeVerifier),
      new MergeBranchTool(gitGateway),
      new PrepareWorktreeTool(gitGateway),
      new ScaffoldProjectTool(scaffolder),
    ];

    const server = ximMcpServerService.createXimMcpServer(config, tools, { repository });
    const client = new Client({ name: "xim-test-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const serverVersion = client.getServerVersion();
      assert.equal(serverVersion?.name, "xim");
      assert.equal(serverVersion?.version, XIM_VERSION);

      const { tools: listedTools } = await client.listTools();
      assert.equal(listedTools.length, 12);
      const toolMap = new Map(listedTools.map((tool) => [tool.name, tool]));

      for (const [toolName, expectedHints] of Object.entries(EXPECTED_TOOL_ANNOTATIONS)) {
        const listed = toolMap.get(toolName);
        assert.ok(listed !== undefined, `Missing tool ${toolName}`);
        assert.equal(typeof listed.annotations?.readOnlyHint, "boolean");
        assert.equal(typeof listed.annotations?.destructiveHint, "boolean");
        assert.equal(typeof listed.annotations?.idempotentHint, "boolean");
        assert.equal(typeof listed.annotations?.openWorldHint, "boolean");
        assert.equal(listed.annotations?.readOnlyHint, expectedHints.readOnlyHint);
        assert.equal(listed.annotations?.destructiveHint, expectedHints.destructiveHint);
        assert.equal(listed.annotations?.idempotentHint, expectedHints.idempotentHint);
        assert.equal(listed.annotations?.openWorldHint, expectedHints.openWorldHint);
      }

      const { resources } = await client.listResources();
      assert.ok(resources.some((resource) => resource.uri === "xim://playbooks/core"));
      assert.ok(resources.some((resource) => resource.uri === "xim://playbooks/owasp"));
      assert.ok(resources.some((resource) => resource.uri === "xim://playbooks/ui-ux"));
      assert.ok(resources.length >= 30);

      const uiUxResource = await client.readResource({ uri: "xim://playbooks/ui-ux" });
      const uiUxFirst = uiUxResource.contents[0];
      assert.ok(uiUxFirst !== undefined && "text" in uiUxFirst);
      assert.match(uiUxFirst.text, /ui-design-principles/);
      assert.match(uiUxFirst.text, /ux-engineering-and-usability/);
      assert.match(uiUxFirst.text, /design-system-context-engine/);
      assert.equal(uiUxFirst.text.includes("isCore:"), false);

      const owaspResource = await client.readResource({ uri: "xim://playbooks/owasp" });
      const owaspFirst = owaspResource.contents[0];
      assert.ok(owaspFirst !== undefined && "text" in owaspFirst);
      assert.match(owaspFirst.text, /owasp-01-2025/);
      assert.match(owaspFirst.text, /owasp-10-2025/);
      assert.match(owaspFirst.text, /owasp-01-2021/);
      assert.match(owaspFirst.text, /owasp-10-2021/);
      assert.match(owaspFirst.text, /owasp-asvs-verification-standard/);
      assert.match(owaspFirst.text, /owasp-cheat-sheet-series/);
      assert.match(owaspFirst.text, /owasp-wstg-testing-guide/);
      assert.equal(owaspFirst.text.includes("isCore:"), false);

      const { resourceTemplates } = await client.listResourceTemplates();
      assert.ok(
        resourceTemplates.some((template) => template.uriTemplate === "xim://playbooks/{slug}"),
      );

      const coreResource = await client.readResource({ uri: "xim://playbooks/core" });
      const coreFirst = coreResource.contents[0];
      assert.ok(coreFirst !== undefined && "text" in coreFirst);
      assert.match(coreFirst.text, /anti-slop-guardrails/);
      assert.match(coreFirst.text, /requirements-and-sdlc/);
      assert.equal(coreFirst.text.includes("problemSignals:"), false);

      const namingResource = await client.readResource({
        uri: "xim://playbooks/naming-conventions",
      });
      const namingFirst = namingResource.contents[0];
      assert.ok(namingFirst !== undefined && "text" in namingFirst);
      assert.match(namingFirst.text, /Naming Conventions/i);
      assert.equal(namingFirst.text.includes("isCore:"), false);

      const { prompts } = await client.listPrompts();
      const promptNames = prompts.map((prompt) => prompt.name);
      assert.ok(promptNames.includes("xim-plan-requirements"));
      assert.ok(promptNames.includes("xim-tdd-feature"));
      assert.ok(promptNames.includes("xim-fix-bug"));
      assert.ok(promptNames.includes("xim-architecture-review"));
      assert.ok(promptNames.includes("xim-design-ui"));

      const designUiPrompt = await client.getPrompt({
        name: "xim-design-ui",
        arguments: { featureOrScreen: "billing checkout drawer", cwd: "/tmp/ui" },
      });
      const designUiContent = designUiPrompt.messages[0]?.content;
      assert.ok(designUiContent !== undefined && designUiContent.type === "text");
      assert.match(designUiContent.text, /ui-ux/);
      assert.match(designUiContent.text, /design tokens/i);
      assert.match(designUiContent.text, /8-state/i);
      assert.match(designUiContent.text, /xim_scan_code/);
      assert.match(designUiContent.text, /\/tmp\/ui/);

      const planReqPrompt = await client.getPrompt({
        name: "xim-plan-requirements",
        arguments: { request: "multi-tenant webhook billing", cwd: "/tmp/billing" },
      });
      const planReqContent = planReqPrompt.messages[0]?.content;
      assert.ok(planReqContent !== undefined && planReqContent.type === "text");
      assert.match(planReqContent.text, /requirements-and-sdlc/);
      assert.match(planReqContent.text, /Given-When-Then/);
      assert.match(planReqContent.text, /Non-Functional/);
      assert.match(planReqContent.text, /\/tmp\/billing/);

      const tddPrompt = await client.getPrompt({
        name: "xim-tdd-feature",
        arguments: { task: "add oauth login", cwd: "/tmp/demo" },
      });
      assert.ok(tddPrompt.messages.length > 0);
      const firstMessageContent = tddPrompt.messages[0]?.content;
      assert.ok(firstMessageContent !== undefined && firstMessageContent.type === "text");
      assert.match(firstMessageContent.text, /xim_recommend_pattern/);
      assert.match(firstMessageContent.text, /xim_design_architecture/);
      assert.match(firstMessageContent.text, /xim_read_architecture/);
      assert.match(firstMessageContent.text, /\/tmp\/demo/);

      const toolResult = await client.callTool({
        name: "xim_recommend_pattern",
        arguments: {
          taskOrSmell: "strategy pattern multiple target installers",
        },
      });
      const responseText = extractFirstTextContent(toolResult.content);
      assert.match(responseText, /## Strategy \[GoF Behavioral\]/);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });

  void it("pins patched zod >= 4.6.6, registers all 11 tools with inline boolean hints, and invokes all 11 tools end-to-end by name", async () => {
    const rawManifest = await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8");
    const parsedManifest: unknown = JSON.parse(rawManifest);
    assert.ok(filesystemPathService.isPlainRecord(parsedManifest));
    const manifestBin = parsedManifest["bin"];
    assert.ok(filesystemPathService.isPlainRecord(manifestBin));
    assert.equal(manifestBin["xim"], "dist/main.js");

    const rawLockfile = await readFile(path.join(PACKAGE_ROOT, "package-lock.json"), "utf8");
    const parsedLockfile: unknown = JSON.parse(rawLockfile);
    assert.ok(filesystemPathService.isPlainRecord(parsedLockfile));
    const packages = parsedLockfile["packages"];
    assert.ok(filesystemPathService.isPlainRecord(packages));
    const zodPkg = packages["node_modules/zod"];
    assert.ok(filesystemPathService.isPlainRecord(zodPkg));
    const zodVersion = typeof zodPkg["version"] === "string" ? zodPkg["version"] : "";
    assert.equal(
      compareSemverAtLeast(zodVersion, 4, 6, 6),
      true,
      `Expected resolved zod >= 4.6.6 (GHSA-mrhx-c7xc-m3w5), got '${zodVersion}'`,
    );

    const manifestDependencies = parsedManifest["dependencies"];
    assert.ok(filesystemPathService.isPlainRecord(manifestDependencies));
    assert.deepEqual(
      Object.keys(manifestDependencies).sort((left, right) => left.localeCompare(right)),
      ["@modelcontextprotocol/sdk", "zod"],
    );

    assert.equal(packages["node_modules/markdownlint"], undefined);
    assert.equal(packages["node_modules/micromark-extension-math"], undefined);
    assert.equal(packages["node_modules/katex"], undefined);

    const manifestOverrides = parsedManifest["overrides"];
    assert.ok(filesystemPathService.isPlainRecord(manifestOverrides));
    assert.equal(manifestOverrides["katex"], undefined);
    const requiredSocketOverrides: readonly string[] = [
      "es-define-property",
      "function-bind",
      "gopd",
      "has-symbols",
      "hasown",
      "object-assign",
      "safer-buffer",
      "side-channel",
    ];
    for (const overrideName of requiredSocketOverrides) {
      const overrideSpec: unknown = manifestOverrides[overrideName];
      assert.equal(
        typeof overrideSpec === "string" && overrideSpec.startsWith("npm:@socketregistry/"),
        true,
        `Expected package.json override for '${overrideName}' to target @socketregistry`,
      );
    }

    const eslintPkg = packages["node_modules/eslint"];
    assert.ok(filesystemPathService.isPlainRecord(eslintPkg));
    const eslintVersion = typeof eslintPkg["version"] === "string" ? eslintPkg["version"] : "";
    assert.equal(
      compareSemverAtLeast(eslintVersion, 10, 0, 0),
      true,
      `Expected resolved eslint >= 10.0.0, got '${eslintVersion}'`,
    );

    const deprecatedEntries: string[] = [];
    for (const [pkgKey, pkgValue] of Object.entries(packages)) {
      if (
        filesystemPathService.isPlainRecord(pkgValue) &&
        typeof pkgValue["deprecated"] === "string" &&
        pkgValue["deprecated"].length > 0
      ) {
        deprecatedEntries.push(pkgKey);
      }
    }
    assert.deepEqual(deprecatedEntries, []);

    const activeSocketLockEntries: readonly string[] = [
      "node_modules/es-define-property",
      "node_modules/object-assign",
      "node_modules/safer-buffer",
      "node_modules/side-channel",
    ];
    for (const lockKey of activeSocketLockEntries) {
      const entry: unknown = packages[lockKey];
      assert.ok(filesystemPathService.isPlainRecord(entry), `Expected lockfile entry '${lockKey}'`);
      const resolvedUrl = typeof entry["resolved"] === "string" ? entry["resolved"] : "";
      assert.equal(
        resolvedUrl.includes("/@socketregistry/"),
        true,
        `Expected '${lockKey}' to resolve from @socketregistry, got '${resolvedUrl}'`,
      );
    }

    const toolsDir = path.join(PACKAGE_ROOT, "src", "mcp", "class", "tools");
    const toolFiles = (await readdir(toolsDir))
      .filter((name) => name.endsWith("-tool.ts"))
      .sort((left, right) => left.localeCompare(right));
    assert.equal(toolFiles.length, 12);

    for (const fileName of toolFiles) {
      const content = await readFile(path.join(toolsDir, fileName), "utf8");
      assert.match(
        content,
        /server\.registerTool\(\s*"xim_[a-z_]+"/,
        `${fileName} must pass literal tool name to server.registerTool(...)`,
      );
      assert.match(
        content,
        /annotations:\s*\{[\s\S]*readOnlyHint:\s*(?:true|false)[\s\S]*destructiveHint:\s*(?:true|false)[\s\S]*idempotentHint:\s*(?:true|false)[\s\S]*openWorldHint:\s*(?:true|false)[\s\S]*\}/,
        `${fileName} must declare all 4 explicit boolean annotations inline in server.registerTool(...)`,
      );
    }

    const tempRepo = await mkdtemp(path.join(os.tmpdir(), "xim-mcp-e2e-repo-"));
    const tempWorktree = path.join(os.tmpdir(), `xim-mcp-e2e-wt-${Date.now()}`);
    const configLoader = new JsonConfigLoader(PACKAGE_ROOT);
    const config = JsonConfigLoader.createDefaultConfig(PACKAGE_ROOT);
    const createRepo = (loadedConfig: XimConfig): MarkdownKnowledgeRepository =>
      new MarkdownKnowledgeRepository(
        loadedConfig.knowledgeDirs,
        loadedConfig.antiSlop.corePlaybooks,
      );
    const repository = createRepo(config);
    const stackDetector = new ManifestProjectStackDetector();
    const gitGateway = new GitCliGateway(config.gitWorkflow);
    const changeVerifier = new GitDiffVerifier();
    const architectureRepository = new WorkspaceArchitectureRepository();
    const architectureStudio = new HttpArchitectureStudioLauncher(architectureRepository);
    const scaffolder = new CliProjectScaffolder(
      config.gitWorkflow,
      ScaffoldPresetRegistry.createDefault(),
    );

    const tools = [
      new ListKnowledgeTool(repository),
      new GetKnowledgeTool(repository),
      new RecommendPatternTool(repository, stackDetector),
      new DoctorTool(configLoader, createRepo, stackDetector),
      new VerifyChangesTool(changeVerifier),
      new ScanCodeTool(new FilesystemCodeScanner()),
      new ReadArchitectureTool(architectureRepository),
      new DesignArchitectureTool(architectureRepository, architectureStudio),
      new CreateCommitTool(gitGateway, changeVerifier),
      new MergeBranchTool(gitGateway),
      new PrepareWorktreeTool(gitGateway),
      new ScaffoldProjectTool(scaffolder),
    ];

    const server = ximMcpServerService.createXimMcpServer(config, tools, { repository });
    const client = new Client({ name: "xim-e2e-client", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      await execFileAsync("git", ["init", "-b", "main"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.name", "Xim Test"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.email", "xim@example.com"], { cwd: tempRepo });
      await writeFile(path.join(tempRepo, "README.md"), "# Demo\n", "utf8");
      await execFileAsync("git", ["add", "-A"], { cwd: tempRepo });
      await execFileAsync("git", ["commit", "-m", "chore: initial commit"], { cwd: tempRepo });
      await execFileAsync("git", ["checkout", "-b", "dev"], { cwd: tempRepo });

      const listRes = await client.callTool({
        name: "xim_list_knowledge",
        arguments: { onlyCore: true },
      });
      assert.notEqual(listRes.isError, true);
      assert.match(extractFirstTextContent(listRes.content), /naming-conventions/);

      const getRes = await client.callTool({
        name: "xim_get_knowledge",
        arguments: { slug: "naming-conventions" },
      });
      assert.notEqual(getRes.isError, true);
      assert.match(extractFirstTextContent(getRes.content), /Naming Conventions/i);

      const getOwaspRes = await client.callTool({
        name: "xim_get_knowledge",
        arguments: { slug: "owasp" },
      });
      assert.notEqual(getOwaspRes.isError, true);
      const getOwaspText = extractFirstTextContent(getOwaspRes.content);
      assert.match(getOwaspText, /owasp-01-2025/);
      assert.match(getOwaspText, /owasp-10-2025/);
      assert.match(getOwaspText, /owasp-01-2021/);
      assert.match(getOwaspText, /owasp-10-2021/);
      assert.match(getOwaspText, /owasp-asvs-verification-standard/);
      assert.match(getOwaspText, /owasp-cheat-sheet-series/);
      assert.match(getOwaspText, /owasp-wstg-testing-guide/);
      assert.equal(getOwaspText.includes("Playbook(s) not found"), false);

      const getOwasp2021Res = await client.callTool({
        name: "xim_get_knowledge",
        arguments: { slug: "owasp-2021" },
      });
      assert.notEqual(getOwasp2021Res.isError, true);
      const getOwasp2021Text = extractFirstTextContent(getOwasp2021Res.content);
      assert.match(getOwasp2021Text, /<!-- playbook: owasp-06-2021/);
      assert.match(getOwasp2021Text, /<!-- playbook: owasp-10-2021/);
      assert.equal(getOwasp2021Text.includes("<!-- playbook: owasp-01-2025"), false);

      const recRes = await client.callTool({
        name: "xim_recommend_pattern",
        arguments: { taskOrSmell: "strategy pattern multiple target installers" },
      });
      assert.notEqual(recRes.isError, true);
      assert.match(extractFirstTextContent(recRes.content), /Strategy/);

      const docRes = await client.callTool({
        name: "xim_doctor",
        arguments: { cwd: PACKAGE_ROOT },
      });
      assert.notEqual(docRes.isError, true);
      assert.match(extractFirstTextContent(docRes.content), /Health audit: OK/);

      const verifyRes = await client.callTool({
        name: "xim_verify_changes",
        arguments: { cwd: tempRepo },
      });
      assert.notEqual(verifyRes.isError, true);
      assert.match(extractFirstTextContent(verifyRes.content), /0 violations/);

      const scanRes = await client.callTool({
        name: "xim_scan_code",
        arguments: { cwd: tempRepo },
      });
      assert.notEqual(scanRes.isError, true);
      assert.match(extractFirstTextContent(scanRes.content), /Quality Gate: PASSED/);

      const designRes = await client.callTool({
        name: "xim_design_architecture",
        arguments: {
          title: "Billing Architecture",
          cwd: tempRepo,
          layers: [{ id: "domain", label: "Domain", kind: "domain" }],
          nodes: [{ id: "order", label: "Order", layerId: "domain", kind: "domain" }],
        },
      });
      assert.notEqual(designRes.isError, true);
      assert.match(extractFirstTextContent(designRes.content), /Billing Architecture/);

      const readRes = await client.callTool({
        name: "xim_read_architecture",
        arguments: { cwd: tempRepo },
      });
      assert.notEqual(readRes.isError, true);
      assert.match(extractFirstTextContent(readRes.content), /Order/);

      const worktreeRes = await client.callTool({
        name: "xim_prepare_worktree",
        arguments: {
          cwd: tempRepo,
          branch: "feat/worktree-check",
          worktreePath: tempWorktree,
        },
      });
      assert.notEqual(worktreeRes.isError, true);
      assert.match(extractFirstTextContent(worktreeRes.content), /feat\/worktree-check/);

      await writeFile(path.join(tempRepo, "billing.ts"), "export const total = 42;\n", "utf8");
      const commitRes = await client.callTool({
        name: "xim_create_commit",
        arguments: {
          cwd: tempRepo,
          branch: "feat/protocol-commit",
          type: "feat",
          subject: "add billing entity",
        },
      });
      assert.notEqual(commitRes.isError, true);
      assert.match(extractFirstTextContent(commitRes.content), /feat: add billing entity/);

      const mergeRes = await client.callTool({
        name: "xim_merge_branch",
        arguments: {
          cwd: tempRepo,
          branch: "feat/protocol-commit",
          shouldDeleteBranch: true,
        },
      });
      assert.notEqual(mergeRes.isError, true);
      assert.match(extractFirstTextContent(mergeRes.content), /merged/i);

      const scaffoldRes = await client.callTool({
        name: "xim_scaffold_project",
        arguments: {
          projectName: "demo-app",
          parentDir: tempRepo,
          preset: "vite",
          template: "react-ts",
          isDryRun: true,
        },
      });
      assert.notEqual(scaffoldRes.isError, true);
      assert.match(extractFirstTextContent(scaffoldRes.content), /demo-app/);
    } finally {
      await Promise.all([client.close(), server.close()]);
      await rm(tempWorktree, { recursive: true, force: true });
      await rm(tempRepo, { recursive: true, force: true });
    }
  });
});
