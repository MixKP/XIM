import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ClientInstallerStrategy,
  InstallContext,
  InstallResult,
} from "../../domain/installer.js";

function resolveTargetPath(rawPath: string, workspaceRoot: string, homeDir: string): string {
  if (rawPath.startsWith("~/")) {
    return path.join(homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(workspaceRoot, rawPath);
}

export class AntigravityPluginInstallerStrategy implements ClientInstallerStrategy {
  public readonly mode = "antigravity-plugin" as const;

  public async install(context: InstallContext): Promise<InstallResult> {
    const { scopedConfig } = context;
    if (!scopedConfig.pluginDir) {
      throw new Error(
        `Target '${context.targetName}' (${context.scope}) is missing pluginDir for antigravity-plugin mode.`,
      );
    }

    const pluginRoot = resolveTargetPath(
      scopedConfig.pluginDir,
      context.workspaceRoot,
      context.homeDir,
    );
    const pluginManifestPath = path.join(pluginRoot, "plugin.json");
    const mcpConfigPath = path.join(pluginRoot, "mcp_config.json");
    const skillFilePath = path.join(pluginRoot, "skills", context.serverName, "SKILL.md");

    if (!context.isDryRun) {
      await mkdir(path.dirname(skillFilePath), { recursive: true });

      const pluginManifest = {
        name: context.serverName,
      };
      const mcpConfig = {
        mcpServers: {
          [context.serverName]: context.mcpEntry,
        },
      };

      await writeFile(pluginManifestPath, `${JSON.stringify(pluginManifest, null, 2)}\n`, "utf8");
      await writeFile(mcpConfigPath, `${JSON.stringify(mcpConfig, null, 2)}\n`, "utf8");
      await writeFile(skillFilePath, context.skillMarkdownContent, "utf8");
    }

    return {
      targetName: context.targetName,
      scope: context.scope,
      writtenPaths: [pluginManifestPath, mcpConfigPath, skillFilePath],
      isDryRun: context.isDryRun,
    };
  }
}
