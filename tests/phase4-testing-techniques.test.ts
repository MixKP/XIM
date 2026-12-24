import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import { DoctorCommand } from "../src/cli/class/commands/doctor-command.js";
import { targetInstallPlannerService } from "../src/cli/class/target-install-planner-service.js";
import { codeMetricsService } from "../src/domain/class/scan/code-metrics-service.js";
import { commandSuggestionService } from "../src/domain/class/foundation/command-suggestion-service.js";
import { gitCommitService } from "../src/domain/class/git/git-commit-service.js";
import { projectStackService } from "../src/domain/class/knowledge/project-stack-service.js";
import type { ArchitectureStudioLauncher } from "../src/domain/interface/architecture-studio-launcher.js";
import type { ChangeVerifier } from "../src/domain/interface/change-verifier.js";
import type { ProjectScaffolder } from "../src/domain/interface/project-scaffolder.js";
import type { ArchitectureDiagramSpec } from "../src/domain/model/architecture-diagram.js";
import type { KnowledgeAuditIssue, KnowledgeEntry } from "../src/domain/model/knowledge.js";
import type {
  LoadedConfigResult,
  McpCommandConfig,
  PackageAssetHealth,
  XimConfig,
} from "../src/domain/model/setup-config.js";
import type { ArchitectureRepository } from "../src/domain/repository/architecture-repository.js";
import type { ConfigLoader } from "../src/domain/repository/config-loader.js";
import type { KnowledgeRepository } from "../src/domain/repository/knowledge-repository.js";
import { DesignArchitectureTool } from "../src/mcp/class/tools/design-architecture-tool.js";
import { DoctorTool } from "../src/mcp/class/tools/doctor-tool.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";
import { ListKnowledgeTool } from "../src/mcp/class/tools/list-knowledge-tool.js";
import { ReadArchitectureTool } from "../src/mcp/class/tools/read-architecture-tool.js";
import { ScaffoldProjectTool } from "../src/mcp/class/tools/scaffold-project-tool.js";
import { VerifyChangesTool } from "../src/mcp/class/tools/verify-changes-tool.js";

const createStubKnowledgeRepository = (
  issues: readonly KnowledgeAuditIssue[],
  shouldThrow: boolean = false,
): KnowledgeRepository => {
  const throwIfConfigured = (): void => {
    if (shouldThrow) {
      throw new Error("disk I/O failure");
    }
  };
  return {
    findSummaries: () => {
      throwIfConfigured();
      return Promise.resolve([]);
    },
    findBySlug: () => {
      throwIfConfigured();
      return Promise.resolve(null);
    },
    findManyBySlugs: () => {
      throwIfConfigured();
      return Promise.resolve([]);
    },
    recommendPatterns: () => {
      throwIfConfigured();
      return Promise.resolve([]);
    },
    auditHealth: () => {
      throwIfConfigured();
      return Promise.resolve(issues);
    },
  };
};

const createStubConfigLoader = (
  assets: PackageAssetHealth,
  shouldThrowOnLoad: boolean = false,
): ConfigLoader => {
  const config = JsonConfigLoader.createDefaultConfig("/pkg");
  return {
    load: (): Promise<LoadedConfigResult> => {
      if (shouldThrowOnLoad) {
        return Promise.reject(new Error("config read error"));
      }
      return Promise.resolve({ config, configSourcePath: null });
    },
    resolveMcpServerEntry: (cfg: XimConfig) => JsonConfigLoader.resolveServerEntry(cfg, "/pkg"),
    readPackageTemplates: () => Promise.resolve({ skillMarkdownContent: "# skill" }),
    writeStarterConfig: () => Promise.resolve("/workspace/xim.config.json"),
    inspectPackageAssets: () => Promise.resolve(assets),
  };
};

void describe("Phase 4 Software Testing Techniques (EP, Decision Table, State Transition, Basis Path, Loop & Port Stubs)", () => {
  void it("applies Equivalence Partitioning & Lexer State Transitions on codeMetricsService", () => {
    const validPython = [
      "# def ignored(a, b, c, d, e, f, g):",
      "def compute(self, a, b, c, d, e):",
      "    return a + b + c + d + e",
    ].join("\n");
    assert.equal(codeMetricsService.analyzeCodeFileMetrics("src/calc.py", validPython).length, 0);

    const invalidPython = [
      "def overloaded(self, a, b, c, d, e, f):",
      "    return a + b + c + d + e + f",
    ].join("\n");
    const pyViolations = codeMetricsService.analyzeCodeFileMetrics("src/calc.py", invalidPython);
    assert.equal(pyViolations.length, 1);
    assert.equal(pyViolations[0]?.ruleId, "excessive-parameter-count");

    const goViolating = [
      "package orders",
      "func (s *OrderSvc) Process(a, b, c, d, e, f int) {",
      "  if a > 0 {",
      "    for i := 0; i < b; i++ {",
      "      if c > 0 {",
      "        for d > 0 {",
      "          if e > 0 {",
      "            d--",
      "          }",
      "        }",
      "      }",
      "    }",
      "  }",
      "}",
    ].join("\n");
    const goViolations = codeMetricsService.analyzeCodeFileMetrics("src/orders.go", goViolating);
    assert.ok(goViolations.some((v) => v.ruleId === "excessive-parameter-count"));
    assert.ok(goViolations.some((v) => v.ruleId === "deep-nesting-complexity"));

    const blockStart = `${"/"}${"*"}`;
    const blockEnd = `${"*"}${"/"}`;
    const maskedSource = [
      `${blockStart} if (a) { if (b) { if (c) { if (d) { if (e) {} } } } } ${blockEnd}`,
      'export const escaped = "if (a) { \\" { { { { }";',
      "export const regexWithBraces = /[{{{{]/;",
    ].join("\n");
    assert.equal(codeMetricsService.analyzeCodeFileMetrics("src/clean.ts", maskedSource).length, 0);

    assert.equal(codeMetricsService.analyzeCodeFileMetrics("docs/guide.md", goViolating).length, 0);
    assert.equal(
      codeMetricsService.analyzeCodeFileMetrics("src/order.spec.ts", goViolating).length,
      0,
    );
  });

  void it("applies Decision Table Testing on JsonConfigLoader.resolveServerEntry and DoctorTool/DoctorCommand", async () => {
    const baseConfig = JsonConfigLoader.createDefaultConfig("/pkg");
    const mcpModeRows: ReadonlyArray<{
      readonly mcpCommand: McpCommandConfig;
      readonly expectedCommand: string;
      readonly expectedArgs: readonly string[];
    }> = [
      {
        mcpCommand: { mode: "local-node" },
        expectedCommand: "node",
        expectedArgs: ["/pkg/dist/main.js", "mcp"],
      },
      {
        mcpCommand: { mode: "global-bin" },
        expectedCommand: "xim",
        expectedArgs: ["mcp"],
      },
      {
        mcpCommand: { mode: "npx" },
        expectedCommand: "npx",
        expectedArgs: ["-y", "@mixkp/xim", "mcp"],
      },
      {
        mcpCommand: { mode: "custom", command: "bun", args: ["run", "mcp"] },
        expectedCommand: "bun",
        expectedArgs: ["run", "mcp"],
      },
      {
        mcpCommand: { mode: "custom", command: "deno" },
        expectedCommand: "deno",
        expectedArgs: ["mcp"],
      },
    ];

    for (const row of mcpModeRows) {
      const resolved = JsonConfigLoader.resolveServerEntry(
        { ...baseConfig, mcpCommand: row.mcpCommand },
        "/pkg",
      );
      assert.equal(resolved.command, row.expectedCommand);
      assert.deepEqual(resolved.args, row.expectedArgs);
    }

    const missingAssets: PackageAssetHealth = {
      skillTemplatePath: "/pkg/skills/xim/SKILL.md",
      hasSkillTemplate: false,
      rulesTemplatePath: "/pkg/skills/xim/AGENTS.md",
      hasRulesTemplate: false,
      distMainPath: "/pkg/dist/main.js",
      hasDistMain: false,
    };
    const healthIssues: readonly KnowledgeAuditIssue[] = [
      {
        slug: "broken-guide",
        sourcePath: "/pkg/knowledge/broken-guide.md",
        severity: "error",
        message: "Missing frontmatter summary.",
      },
    ];

    const doctorToolWithIssues = new DoctorTool(createStubConfigLoader(missingAssets), () =>
      createStubKnowledgeRepository(healthIssues),
    );
    const issueResponse = await doctorToolWithIssues.execute({});
    const issueText = issueResponse.content[0]?.text ?? "";
    assert.match(issueText, /Health audit: FAILED \(1 error\(s\)\)/);
    assert.match(issueText, /broken-guide: Missing frontmatter summary/);

    const failingDoctorTool = new DoctorTool(createStubConfigLoader(missingAssets, true), () =>
      createStubKnowledgeRepository([]),
    );
    const errorResponse = await failingDoctorTool.execute({});
    assert.equal(errorResponse.isError, true);
    assert.match(errorResponse.content[0]?.text ?? "", /config read error/);

    const doctorCommandWithIssues = new DoctorCommand(createStubConfigLoader(missingAssets), () =>
      createStubKnowledgeRepository(healthIssues),
    );
    assert.equal(await doctorCommandWithIssues.execute([]), 1);
    assert.equal(await doctorCommandWithIssues.execute(["--unknown-flag"]), 1);

    const failingDoctorCommand = new DoctorCommand(
      createStubConfigLoader(missingAssets, true),
      () => createStubKnowledgeRepository([]),
    );
    await assert.rejects(() => failingDoctorCommand.execute([]), /config read error/);
  });

  void it("applies State Transition Testing on gitCommitService and targetInstallPlannerService", () => {
    assert.match(
      gitCommitService.formatCommitReceipt({
        status: "noop",
        branch: "feat/demo",
        header: "feat: demo",
        stagedFileCount: 0,
      }),
      /^noop \[feat\/demo\] nothing to commit$/,
    );
    assert.match(
      gitCommitService.formatMergeReceipt({
        status: "noop",
        sourceBranch: "feat/demo",
        targetBranch: "dev",
        shortSha: "abc1234",
        isBranchDeleted: false,
      }),
      /^noop \[feat\/demo -> dev\] already up to date at abc1234$/,
    );
    assert.match(
      gitCommitService.formatMergeReceipt({
        status: "conflict",
        sourceBranch: "feat/demo",
        targetBranch: "dev",
        conflictingFiles: ["src/a.ts", "src/b.ts"],
      }),
      /conflict \[feat\/demo -> dev\].*src\/a\.ts, src\/b\.ts/,
    );
    assert.match(
      gitCommitService.formatWorktreeReceipt({
        status: "reused",
        branch: "feat/demo",
        baseBranch: "dev",
        worktreePath: "/tmp/wt",
        shortSha: "abc1234",
      }),
      /^ok abc1234 \[feat\/demo\] worktree reused at \/tmp\/wt \(base: dev\)$/,
    );

    const breakingParsed = gitCommitService.parseHumanCommitInput(["feat(api)!: change schema"]);
    assert.equal(breakingParsed.type, "feat");
    assert.equal(breakingParsed.scope, "api");
    assert.equal(breakingParsed.isBreaking, true);
    assert.equal(breakingParsed.subject, "change schema");

    const plainParsed = gitCommitService.parseHumanCommitInput(["polish login button spacing"]);
    assert.equal(plainParsed.type, "feat");
    assert.equal(plainParsed.subject, "polish login button spacing");

    assert.throws(
      () => gitCommitService.parseHumanCommitInput(["   "]),
      /Commit message is required/,
    );

    const defaultConfig = JsonConfigLoader.createDefaultConfig("/pkg");
    const customConfig: XimConfig = {
      ...defaultConfig,
      targets: {
        ...defaultConfig.targets,
        disabledClient: {
          enabled: false,
          project: { mode: "mcp-and-skill", mcpConfigPath: ".mcp.json", skillDir: ".skills" },
        },
        projectOnly: {
          enabled: true,
          project: { mode: "mcp-and-skill", mcpConfigPath: ".mcp.json", skillDir: ".skills" },
        },
      },
    };

    const plan = targetInstallPlannerService.planValidatedTargets(
      customConfig,
      ["antigravity", "disabledClient"],
      "project",
    );
    assert.equal(plan.planned.length, 1);
    assert.deepEqual(plan.skippedDisabled, ["disabledClient"]);

    assert.throws(
      () =>
        targetInstallPlannerService.planValidatedTargets(customConfig, ["projectOnly"], "global"),
      /does not define a 'global' scope/,
    );
  });

  void it("applies White-Box Basis Path & Loop Testing (0, 1, 2, m, max, max+1) on commandSuggestionService and projectStackService", () => {
    assert.equal(commandSuggestionService.computeEditDistance("", ""), 0);
    assert.equal(commandSuggestionService.computeEditDistance("", "abc"), 3);
    assert.equal(commandSuggestionService.computeEditDistance("abc", ""), 3);
    assert.equal(commandSuggestionService.computeEditDistance("arch", "arch"), 0);
    assert.equal(commandSuggestionService.computeEditDistance("create", "craete"), 2);

    assert.equal(commandSuggestionService.suggestClosestCommand("create", []), null);
    assert.equal(commandSuggestionService.suggestClosestCommand("   ", ["create", "arch"]), null);
    assert.equal(
      commandSuggestionService.suggestClosestCommand("craete", ["create", "arch"], 2),
      "create",
    );
    assert.equal(
      commandSuggestionService.suggestClosestCommand("zzzzzz", ["create", "arch"], 2),
      null,
    );

    const makeEntry = (slug: string, category: KnowledgeEntry["category"]): KnowledgeEntry => ({
      slug,
      title: slug,
      category,
      tags: [slug],
      summary: slug,
      isCore: false,
      sourcePath: `/pkg/knowledge/${slug}.md`,
      content: "",
      rawMarkdown: "",
      patterns: [],
    });

    const coreEntry = makeEntry("anti-slop-guardrails", "anti-slop");
    const tsEntry = makeEntry("typescript-best-practices", "language");
    const goEntry = makeEntry("go-best-practices", "language");
    const vueEntry = makeEntry("vue-best-practices", "framework");
    const reactEntry = makeEntry("react-nextjs-best-practices", "framework");

    const emptySet = new Set<string>();
    const tsLangSet = new Set<string>(["typescript-best-practices"]);
    const vueFrameworkSet = new Set<string>(["vue-best-practices"]);

    assert.equal(projectStackService.isEntryCompatibleWithStack(tsEntry, emptySet, emptySet), true);
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(coreEntry, tsLangSet, emptySet),
      true,
    );
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(tsEntry, tsLangSet, emptySet),
      true,
    );
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(goEntry, tsLangSet, emptySet),
      false,
    );
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(vueEntry, emptySet, vueFrameworkSet),
      true,
    );
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(reactEntry, emptySet, vueFrameworkSet),
      false,
    );

    const htmlEntry = makeEntry("html-best-practices", "language");
    const goLangSet = new Set<string>(["go-best-practices"]);
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(htmlEntry, goLangSet, emptySet),
      false,
    );
    assert.equal(
      projectStackService.isEntryCompatibleWithStack(htmlEntry, tsLangSet, vueFrameworkSet),
      true,
    );
  });

  void it("applies Top-Down Port Stubs & Error-Path Coverage across Inbound MCP Tools", async () => {
    const emptyArchSpec: ArchitectureDiagramSpec = {
      title: "Empty",
      layers: [],
      nodes: [],
      edges: [],
    };
    const missingArchRepo: ArchitectureRepository = {
      saveDiagramXml: () => Promise.resolve(),
      readDiagramXml: () => Promise.resolve(null),
      scanWorkspaceArchitecture: () => Promise.resolve(emptyArchSpec),
    };
    const readMissing = await new ReadArchitectureTool(missingArchRepo).execute({ cwd: "/tmp" });
    assert.equal(readMissing.isError, true);
    assert.match(readMissing.content[0]?.text ?? "", /Architecture diagram not found/);

    const throwingArchRepo: ArchitectureRepository = {
      saveDiagramXml: () => Promise.reject(new Error("write permission denied")),
      readDiagramXml: () => Promise.reject(new Error("read permission denied")),
      scanWorkspaceArchitecture: () => Promise.resolve(emptyArchSpec),
    };
    const readError = await new ReadArchitectureTool(throwingArchRepo).execute({ cwd: "/tmp" });
    assert.equal(readError.isError, true);
    assert.match(readError.content[0]?.text ?? "", /read permission denied/);

    const designWriteError = await new DesignArchitectureTool(throwingArchRepo).execute({
      title: "Broken Write",
      nodes: [{ id: "n1", label: "Core", kind: "domain" }],
    });
    assert.equal(designWriteError.isError, true);
    assert.match(designWriteError.content[0]?.text ?? "", /write permission denied/);

    let didLaunchStudio = false;
    const stubStudioLauncher: ArchitectureStudioLauncher = {
      launchStudio: (request) => {
        didLaunchStudio = true;
        return Promise.resolve({
          studioUrl: "http://127.0.0.1:41234",
          diagramFilePath: request.diagramFilePath,
          didAutoImportFromWorkspace: false,
          waitUntilClosed: () => Promise.resolve(),
          closeServer: () => Promise.resolve(),
        });
      },
    };
    const designWithStudio = await new DesignArchitectureTool(
      missingArchRepo,
      stubStudioLauncher,
    ).execute({
      title: "Studio Preview",
      nodes: [{ id: "n1", label: "Order Core", kind: "domain" }],
      shouldOpenStudio: true,
    });
    assert.equal(designWithStudio.isError, undefined);
    assert.equal(didLaunchStudio, true);
    assert.match(designWithStudio.content[0]?.text ?? "", /http:\/\/127\.0\.0\.1:41234/);

    const throwingKnowledgeRepo = createStubKnowledgeRepository([], true);
    await assert.rejects(
      () => new GetKnowledgeTool(throwingKnowledgeRepo).execute({ slug: "tdd-and-testing" }),
      /disk I\/O failure/,
    );
    await assert.rejects(
      () => new ListKnowledgeTool(throwingKnowledgeRepo).execute({}),
      /disk I\/O failure/,
    );

    const throwingVerifier: ChangeVerifier = {
      verify: () => Promise.reject(new Error("git diff failed")),
    };
    const verifyError = await new VerifyChangesTool(throwingVerifier).execute({ cwd: "/tmp" });
    assert.equal(verifyError.isError, true);
    assert.match(verifyError.content[0]?.text ?? "", /git diff failed/);

    const throwingScaffolder: ProjectScaffolder = {
      scaffold: () => Promise.reject(new Error("scaffold CLI unavailable")),
    };
    const scaffoldError = await new ScaffoldProjectTool(throwingScaffolder).execute({
      projectName: "demo-app",
      preset: "ts-clean",
    });
    assert.equal(scaffoldError.isError, true);
    assert.match(scaffoldError.content[0]?.text ?? "", /scaffold CLI unavailable/);
  });
});
