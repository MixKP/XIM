import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ClientInstallerStrategy } from "../../../domain/interface/client-installer-strategy.js";
import type { InstallContext, InstallResult } from "../../../domain/model/client-installer.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

export class AntigravityPluginInstallerStrategy implements ClientInstallerStrategy {
  public readonly mode = "antigravity-plugin" as const;

  public async install(context: InstallContext): Promise<InstallResult> {
    const { scopedConfig } = context;
    if (scopedConfig.mode !== "antigravity-plugin") {
      throw new Error(
        `Target '${context.targetName}' (${context.scope}) expected mode 'antigravity-plugin', received '${scopedConfig.mode}'.`,
      );
    }

    const pluginRoot = filesystemPathService.resolveUserPath(
      scopedConfig.pluginDir,
      context.workspaceRoot,
      context.homeDir,
    );
    const pluginManifestPath = path.join(pluginRoot, "plugin.json");
    const mcpConfigPath = path.join(pluginRoot, "mcp_config.json");
    const skillFilePath = path.join(pluginRoot, "skills", context.serverName, "SKILL.md");
    const ruleFilePath = path.join(pluginRoot, "rules", "AGENTS.md");
    const hasRouterRule =
      context.routerRuleMarkdownContent !== undefined &&
      context.routerRuleMarkdownContent.trim().length > 0;

    if (!context.isDryRun) {
      await mkdir(path.dirname(skillFilePath), { recursive: true });

      const pluginManifest = {
        name: context.serverName,
        description: "MCP tools and skill for developing software like a software engineer",
      };
      const mcpConfig = {
        mcpServers: {
          [context.serverName]: context.mcpEntry,
        },
      };

      await writeFile(pluginManifestPath, `${JSON.stringify(pluginManifest, null, 2)}\n`, "utf8");
      await writeFile(mcpConfigPath, `${JSON.stringify(mcpConfig, null, 2)}\n`, "utf8");
      await writeFile(skillFilePath, context.skillMarkdownContent, "utf8");

      if (hasRouterRule && context.routerRuleMarkdownContent !== undefined) {
        await mkdir(path.dirname(ruleFilePath), { recursive: true });
        await writeFile(ruleFilePath, context.routerRuleMarkdownContent, "utf8");
      }
    }

    const writtenPaths = hasRouterRule
      ? [pluginManifestPath, mcpConfigPath, skillFilePath, ruleFilePath]
      : [pluginManifestPath, mcpConfigPath, skillFilePath];

    return {
      targetName: context.targetName,
      scope: context.scope,
      writtenPaths,
      isDryRun: context.isDryRun,
    };
  }
}
