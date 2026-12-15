import { access, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import type { XimConfig } from "../domain/config.js";
import type { ResolvedMcpServerEntry } from "../domain/installer.js";

const scopedTargetConfigSchema = z
  .object({
    mode: z.enum(["mcp-and-skill", "antigravity-plugin"]),
    mcpConfigPath: z.string().min(1).optional(),
    skillDir: z.string().min(1).optional(),
    pluginDir: z.string().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "mcp-and-skill") {
      if (!value.mcpConfigPath) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "mcpConfigPath is required when mode is 'mcp-and-skill'",
          path: ["mcpConfigPath"],
        });
      }
      if (!value.skillDir) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "skillDir is required when mode is 'mcp-and-skill'",
          path: ["skillDir"],
        });
      }
    }
    if (value.mode === "antigravity-plugin" && !value.pluginDir) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "pluginDir is required when mode is 'antigravity-plugin'",
        path: ["pluginDir"],
      });
    }
  });

const clientTargetConfigSchema = z.object({
  enabled: z.boolean().default(true),
  project: scopedTargetConfigSchema.optional(),
  global: scopedTargetConfigSchema.optional(),
});

const mcpCommandConfigSchema = z
  .object({
    mode: z.enum(["local-node", "global-bin", "npx", "custom"]).default("local-node"),
    command: z.string().min(1).optional(),
    args: z.array(z.string()).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.mode === "custom" && !value.command) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "command is required when mcpCommand.mode is 'custom'",
        path: ["command"],
      });
    }
  });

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
      requirePatternCheckBeforeCoding: z.boolean().optional(),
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

export interface LoadedConfigResult {
  readonly config: XimConfig;
  readonly configSourcePath: string | null;
}

function expandPath(rawPath: string, baseDir: string, homeDir: string): string {
  if (rawPath.startsWith("~/")) {
    return path.join(homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export function createDefaultXimConfig(packageRoot: string): XimConfig {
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
        "anti-slop-guardrails",
        "engineering-principles",
        "design-pattern-selector",
        "clean-code-architecture",
        "naming-conventions",
        "git-workflow",
      ],
      requirePatternCheckBeforeCoding: true,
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
    },
  };
}

export function resolveMcpServerEntry(
  config: XimConfig,
  packageRoot: string,
): ResolvedMcpServerEntry {
  const { mcpCommand } = config;
  if (mcpCommand.mode === "global-bin") {
    return { command: "xim", args: ["mcp"] };
  }
  if (mcpCommand.mode === "npx") {
    return { command: "npx", args: ["-y", "xim", "mcp"] };
  }
  if (mcpCommand.mode === "custom" && mcpCommand.command) {
    return {
      command: mcpCommand.command,
      args: mcpCommand.args ?? ["mcp"],
    };
  }
  return {
    command: "node",
    args: [path.join(packageRoot, "dist", "bin.js"), "mcp"],
  };
}

export class JsonConfigLoader {
  private readonly packageRoot: string;
  private readonly homeDir: string;

  public constructor(packageRoot: string, homeDir: string = os.homedir()) {
    this.packageRoot = packageRoot;
    this.homeDir = homeDir;
  }

  public async load(
    explicitConfigPath?: string,
    workspaceRoot: string = process.cwd(),
  ): Promise<LoadedConfigResult> {
    const defaults = createDefaultXimConfig(this.packageRoot);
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
      expandPath(dir, configDir, this.homeDir),
    );
    const mergedKnowledgeDirs = Array.from(
      new Set([builtInKnowledgeDir, ...configuredKnowledgeDirs]),
    );

    const mergedTargets = {
      ...defaults.targets,
      ...(parsed.targets ?? {}),
    };

    const config: XimConfig = {
      serverName: parsed.serverName ?? defaults.serverName,
      knowledgeDirs: mergedKnowledgeDirs,
      defaultScope: parsed.defaultScope ?? defaults.defaultScope,
      defaultTargets: parsed.defaultTargets ?? defaults.defaultTargets,
      mcpCommand: parsed.mcpCommand ?? defaults.mcpCommand,
      antiSlop: {
        corePlaybooks: parsed.antiSlop?.corePlaybooks ?? defaults.antiSlop.corePlaybooks,
        requirePatternCheckBeforeCoding:
          parsed.antiSlop?.requirePatternCheckBeforeCoding ??
          defaults.antiSlop.requirePatternCheckBeforeCoding,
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
      targets: mergedTargets,
    };

    return { config, configSourcePath: resolvedConfigPath };
  }

  private async findConfigPath(
    explicitConfigPath: string | undefined,
    workspaceRoot: string,
  ): Promise<string | null> {
    if (explicitConfigPath !== undefined) {
      return expandPath(explicitConfigPath, workspaceRoot, this.homeDir);
    }

    const workspaceConfig = path.join(workspaceRoot, "xim.config.json");
    if (await fileExists(workspaceConfig)) {
      return workspaceConfig;
    }

    const packageConfig = path.join(this.packageRoot, "xim.config.json");
    if (await fileExists(packageConfig)) {
      return packageConfig;
    }

    return null;
  }
}
