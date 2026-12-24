import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import type { ConfigLoader } from "../../domain/repository/config-loader.js";
import type {
  LoadedConfigResult,
  PackageAssetHealth,
  PackageTemplateBundle,
  XimConfig,
} from "../../domain/model/setup-config.js";
import type { ResolvedMcpServerEntry } from "../../domain/model/client-installer.js";
import { XIM_PACKAGE_NAME } from "../../domain/model/version.js";
import { filesystemPathService } from "../class/foundation/filesystem-path-service.js";

const scopedTargetConfigSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("mcp-and-skill"),
    mcpConfigPath: z.string().min(1),
    skillDir: z.string().min(1),
  }),
  z.object({
    mode: z.literal("antigravity-plugin"),
    pluginDir: z.string().min(1),
  }),
]);

const clientTargetConfigSchema = z.object({
  enabled: z.boolean().default(true),
  project: scopedTargetConfigSchema.optional(),
  global: scopedTargetConfigSchema.optional(),
});

const mcpCommandConfigSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("local-node") }),
  z.object({ mode: z.literal("global-bin") }),
  z.object({ mode: z.literal("npx") }),
  z.object({
    mode: z.literal("custom"),
    command: z.string().min(1),
    args: z.array(z.string()).optional(),
  }),
]);

const ximConfigFileSchema = z.object({
  $schema: z.string().optional(),
  serverName: z.string().min(1).optional(),
  knowledgeDirs: z.array(z.string().min(1)).optional(),
  defaultScope: z.enum(["project", "global"]).optional(),
  defaultTargets: z.array(z.string().min(1)).optional(),
  mcpCommand: mcpCommandConfigSchema.optional(),
  antiSlop: z
    .object({
      corePlaybooks: z.array(z.string().min(1)).optional(),
    })
    .optional(),
  gitWorkflow: z
    .object({
      mainBranch: z.string().min(1).optional(),
      devBranch: z.string().min(1).optional(),
      branchPrefixes: z.array(z.string().min(1)).optional(),
      blockDirectCommitOnProtectedBranches: z.boolean().optional(),
      useCommitizenCheck: z.boolean().optional(),
    })
    .optional(),
  targets: z.record(z.string().min(1), clientTargetConfigSchema).optional(),
});

export type { LoadedConfigResult };

export class JsonConfigLoader implements ConfigLoader {
  private readonly packageRoot: string;
  private readonly homeDir: string;

  public constructor(packageRoot: string, homeDir: string = os.homedir()) {
    this.packageRoot = packageRoot;
    this.homeDir = homeDir;
  }

  public static createDefaultConfig(packageRoot: string): XimConfig {
    return {
      serverName: "xim",
      knowledgeDirs: [path.join(packageRoot, "knowledge")],
      defaultScope: "project",
      defaultTargets: ["antigravity"],
      mcpCommand: {
        mode: "local-node",
      },
      antiSlop: {
        corePlaybooks: [
          "requirements-and-sdlc",
          "anti-slop-guardrails",
          "engineering-principles",
          "design-pattern-selector",
          "clean-code-architecture",
          "naming-conventions",
          "tdd-and-testing",
          "git-workflow",
        ],
      },
      gitWorkflow: {
        mainBranch: "main",
        devBranch: "dev",
        branchPrefixes: ["feat", "fix", "refactor", "docs", "test", "chore", "perf", "build", "ci"],
        blockDirectCommitOnProtectedBranches: true,
        useCommitizenCheck: true,
      },
      targets: {
        antigravity: {
          enabled: true,
          project: {
            mode: "antigravity-plugin",
            pluginDir: ".agents/plugins/xim",
          },
          global: {
            mode: "mcp-and-skill",
            mcpConfigPath: "~/.gemini/config/mcp_config.json",
            skillDir: "~/.gemini/config/skills",
          },
        },
        "claude-code": {
          enabled: true,
          project: {
            mode: "mcp-and-skill",
            mcpConfigPath: ".mcp.json",
            skillDir: ".claude/skills",
          },
          global: {
            mode: "mcp-and-skill",
            mcpConfigPath: "~/.claude/mcp.json",
            skillDir: "~/.claude/skills",
          },
        },
        cursor: {
          enabled: true,
          project: {
            mode: "mcp-and-skill",
            mcpConfigPath: ".cursor/mcp.json",
            skillDir: ".cursor/skills",
          },
          global: {
            mode: "mcp-and-skill",
            mcpConfigPath: "~/.cursor/mcp.json",
            skillDir: "~/.cursor/skills",
          },
        },
        windsurf: {
          enabled: true,
          project: {
            mode: "mcp-and-skill",
            mcpConfigPath: ".windsurf/mcp_config.json",
            skillDir: ".windsurf/skills",
          },
          global: {
            mode: "mcp-and-skill",
            mcpConfigPath: "~/.codeium/windsurf/mcp_config.json",
            skillDir: "~/.codeium/windsurf/skills",
          },
        },
      },
    };
  }

  public static resolveServerEntry(config: XimConfig, packageRoot: string): ResolvedMcpServerEntry {
    const { mcpCommand } = config;
    switch (mcpCommand.mode) {
      case "global-bin":
        return { command: "xim", args: ["mcp"] };
      case "npx":
        return { command: "npx", args: ["-y", XIM_PACKAGE_NAME, "mcp"] };
      case "custom":
        return {
          command: mcpCommand.command,
          args: mcpCommand.args ?? ["mcp"],
        };
      case "local-node":
        return {
          command: "node",
          args: [path.join(packageRoot, "dist", "main.js"), "mcp"],
        };
    }
  }

  public resolveMcpServerEntry(config: XimConfig): ResolvedMcpServerEntry {
    return JsonConfigLoader.resolveServerEntry(config, this.packageRoot);
  }

  public async readPackageTemplates(): Promise<PackageTemplateBundle> {
    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const ruleTemplatePath = path.join(this.packageRoot, "skills", "xim", "AGENTS.md");
    const skillMarkdownContent = await readFile(skillTemplatePath, "utf8");
    const hasRuleTemplate = await filesystemPathService.pathExists(ruleTemplatePath);
    const routerRuleMarkdownContent = hasRuleTemplate
      ? await readFile(ruleTemplatePath, "utf8")
      : undefined;

    return {
      skillMarkdownContent,
      routerRuleMarkdownContent,
    };
  }

  public async writeStarterConfig(workspaceRoot: string, isDryRun: boolean): Promise<string> {
    const templateConfigPath = path.join(this.packageRoot, "xim.config.json");
    const destinationConfigPath = path.join(workspaceRoot, "xim.config.json");
    const templateContent = await readFile(templateConfigPath, "utf8");
    if (!isDryRun) {
      await writeFile(destinationConfigPath, templateContent, "utf8");
    }
    return destinationConfigPath;
  }

  public async inspectPackageAssets(): Promise<PackageAssetHealth> {
    const skillTemplatePath = path.join(this.packageRoot, "skills", "xim", "SKILL.md");
    const rulesTemplatePath = path.join(this.packageRoot, "skills", "xim", "AGENTS.md");
    const distMainPath = path.join(this.packageRoot, "dist", "main.js");
    const [hasSkillTemplate, hasRulesTemplate, hasDistMain] = await Promise.all([
      filesystemPathService.pathExists(skillTemplatePath),
      filesystemPathService.pathExists(rulesTemplatePath),
      filesystemPathService.pathExists(distMainPath),
    ]);

    return {
      skillTemplatePath,
      hasSkillTemplate,
      rulesTemplatePath,
      hasRulesTemplate,
      distMainPath,
      hasDistMain,
    };
  }

  public async load(
    explicitConfigPath?: string,
    workspaceRoot: string = process.cwd(),
  ): Promise<LoadedConfigResult> {
    const defaults = JsonConfigLoader.createDefaultConfig(this.packageRoot);
    const resolvedConfigPath = await this.findConfigPath(explicitConfigPath, workspaceRoot);

    if (resolvedConfigPath === null) {
      return { config: defaults, configSourcePath: null };
    }

    const rawJson = await readFile(resolvedConfigPath, "utf8");
    const parsedUnknown: unknown = JSON.parse(rawJson);
    const parsed = ximConfigFileSchema.parse(parsedUnknown);

    const configDir = path.dirname(resolvedConfigPath);
    const builtInKnowledgeDir = path.join(this.packageRoot, "knowledge");
    const configuredKnowledgeDirs = (parsed.knowledgeDirs ?? []).map((dir) =>
      filesystemPathService.resolveUserPath(dir, configDir, this.homeDir),
    );

    const config: XimConfig = {
      serverName: parsed.serverName ?? defaults.serverName,
      knowledgeDirs: Array.from(new Set([builtInKnowledgeDir, ...configuredKnowledgeDirs])),
      defaultScope: parsed.defaultScope ?? defaults.defaultScope,
      defaultTargets: parsed.defaultTargets ?? defaults.defaultTargets,
      mcpCommand: parsed.mcpCommand ?? defaults.mcpCommand,
      antiSlop: {
        corePlaybooks: parsed.antiSlop?.corePlaybooks ?? defaults.antiSlop.corePlaybooks,
      },
      gitWorkflow: {
        mainBranch: parsed.gitWorkflow?.mainBranch ?? defaults.gitWorkflow.mainBranch,
        devBranch: parsed.gitWorkflow?.devBranch ?? defaults.gitWorkflow.devBranch,
        branchPrefixes: parsed.gitWorkflow?.branchPrefixes ?? defaults.gitWorkflow.branchPrefixes,
        blockDirectCommitOnProtectedBranches:
          parsed.gitWorkflow?.blockDirectCommitOnProtectedBranches ??
          defaults.gitWorkflow.blockDirectCommitOnProtectedBranches,
        useCommitizenCheck:
          parsed.gitWorkflow?.useCommitizenCheck ?? defaults.gitWorkflow.useCommitizenCheck,
      },
      targets: {
        ...defaults.targets,
        ...(parsed.targets ?? {}),
      },
    };

    return { config, configSourcePath: resolvedConfigPath };
  }

  private async findConfigPath(
    explicitConfigPath: string | undefined,
    workspaceRoot: string,
  ): Promise<string | null> {
    if (explicitConfigPath !== undefined) {
      return filesystemPathService.resolveUserPath(explicitConfigPath, workspaceRoot, this.homeDir);
    }

    const workspaceConfig = path.join(workspaceRoot, "xim.config.json");
    if (await filesystemPathService.pathExists(workspaceConfig)) {
      return workspaceConfig;
    }

    const packageConfig = path.join(this.packageRoot, "xim.config.json");
    if (await filesystemPathService.pathExists(packageConfig)) {
      return packageConfig;
    }

    return null;
  }
}
