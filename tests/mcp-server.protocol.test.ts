import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { HttpArchitectureStudioLauncher } from "../src/adapters/class/http-architecture-studio-launcher.js";
import { WorkspaceArchitectureRepository } from "../src/adapters/repository/workspace-architecture-repository.js";
import { GitCliGateway } from "../src/adapters/class/git-cli-gateway.js";
import { GitDiffVerifier } from "../src/adapters/class/git-diff-verifier.js";
import { ManifestProjectStackDetector } from "../src/adapters/class/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { CliProjectScaffolder } from "../src/adapters/class/cli-project-scaffolder.js";
import { ScaffoldPresetRegistry } from "../src/adapters/class/scaffold-preset-registry.js";
import { filesystemPathService } from "../src/adapters/class/filesystem-path-service.js";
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
import { VerifyChangesTool } from "../src/mcp/class/tools/verify-changes-tool.js";
import { ximMcpServerService } from "../src/mcp/class/xim-mcp-server.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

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
      const toolMap = new Map(listedTools.map((tool) => [tool.name, tool]));

      for (const readOnlyName of [
        "xim_list_knowledge",
        "xim_get_knowledge",
        "xim_recommend_pattern",
        "xim_doctor",
        "xim_verify_changes",
        "xim_read_architecture",
      ]) {
        const listed = toolMap.get(readOnlyName);
        assert.ok(listed !== undefined, `Missing tool ${readOnlyName}`);
        assert.equal(listed.annotations?.readOnlyHint, true);
        assert.equal(listed.annotations?.destructiveHint, false);
        assert.equal(listed.annotations?.idempotentHint, true);
        assert.equal(listed.annotations?.openWorldHint, false);
      }

      for (const gitToolName of [
        "xim_create_commit",
        "xim_merge_branch",
        "xim_prepare_worktree",
        "xim_design_architecture",
      ]) {
        const listed = toolMap.get(gitToolName);
        assert.ok(listed !== undefined, `Missing tool ${gitToolName}`);
        assert.equal(listed.annotations?.readOnlyHint, false);
        assert.equal(listed.annotations?.destructiveHint, false);
        assert.equal(listed.annotations?.openWorldHint, false);
      }

      const scaffoldTool = toolMap.get("xim_scaffold_project");
      assert.ok(scaffoldTool !== undefined);
      assert.equal(scaffoldTool.annotations?.readOnlyHint, false);
      assert.equal(scaffoldTool.annotations?.openWorldHint, true);

      const { resources } = await client.listResources();
      assert.ok(resources.some((resource) => resource.uri === "xim://playbooks/core"));
      assert.ok(resources.length >= 30);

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
});
