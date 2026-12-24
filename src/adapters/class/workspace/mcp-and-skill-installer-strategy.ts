import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ClientInstallerStrategy } from "../../../domain/interface/client-installer-strategy.js";
import type { InstallContext, InstallResult } from "../../../domain/model/client-installer.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

const mergeMcpServerEntry = (
  existingConfig: Record<string, unknown>,
  serverName: string,
  mcpEntry: InstallContext["mcpEntry"],
): Record<string, unknown> => {
  const existingServersRaw = existingConfig["mcpServers"];
  const existingServers = filesystemPathService.isPlainRecord(existingServersRaw)
    ? existingServersRaw
    : {};

  return {
    ...existingConfig,
    mcpServers: {
      ...existingServers,
      [serverName]: mcpEntry,
    },
  };
};

export class McpAndSkillInstallerStrategy implements ClientInstallerStrategy {
  public readonly mode = "mcp-and-skill" as const;

  public async install(context: InstallContext): Promise<InstallResult> {
    const { scopedConfig } = context;
    if (scopedConfig.mode !== "mcp-and-skill") {
      throw new Error(
        `Target '${context.targetName}' (${context.scope}) expected mode 'mcp-and-skill', received '${scopedConfig.mode}'.`,
      );
    }

    const resolvedMcpPath = filesystemPathService.resolveUserPath(
      scopedConfig.mcpConfigPath,
      context.workspaceRoot,
      context.homeDir,
    );
    const resolvedSkillPath = path.join(
      filesystemPathService.resolveUserPath(
        scopedConfig.skillDir,
        context.workspaceRoot,
        context.homeDir,
      ),
      context.serverName,
      "SKILL.md",
    );

    if (!context.isDryRun) {
      const existingConfig = await filesystemPathService.readValidatedJsonObject(resolvedMcpPath);
      const updatedConfig = mergeMcpServerEntry(
        existingConfig,
        context.serverName,
        context.mcpEntry,
      );

      await mkdir(path.dirname(resolvedMcpPath), { recursive: true });
      await writeFile(resolvedMcpPath, `${JSON.stringify(updatedConfig, null, 2)}\n`, "utf8");

      await mkdir(path.dirname(resolvedSkillPath), { recursive: true });
      await writeFile(resolvedSkillPath, context.skillMarkdownContent, "utf8");
    }

    return {
      targetName: context.targetName,
      scope: context.scope,
      writtenPaths: [resolvedMcpPath, resolvedSkillPath],
      isDryRun: context.isDryRun,
    };
  }
}
