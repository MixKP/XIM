import { mkdir, readFile, writeFile } from "node:fs/promises";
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

async function readExistingJsonObject(filePath: string): Promise<Record<string, unknown>> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export class McpAndSkillInstallerStrategy implements ClientInstallerStrategy {
  public readonly mode = "mcp-and-skill" as const;

  public async install(context: InstallContext): Promise<InstallResult> {
    const { scopedConfig } = context;
    if (!scopedConfig.mcpConfigPath || !scopedConfig.skillDir) {
      throw new Error(
        `Target '${context.targetName}' (${context.scope}) is missing mcpConfigPath or skillDir.`,
      );
    }

    const resolvedMcpPath = resolveTargetPath(
      scopedConfig.mcpConfigPath,
      context.workspaceRoot,
      context.homeDir,
    );
    const resolvedSkillPath = path.join(
      resolveTargetPath(scopedConfig.skillDir, context.workspaceRoot, context.homeDir),
      context.serverName,
      "SKILL.md",
    );

    if (!context.isDryRun) {
      const existingConfig = await readExistingJsonObject(resolvedMcpPath);
      const existingServersRaw = existingConfig["mcpServers"];
      const existingServers =
        typeof existingServersRaw === "object" &&
        existingServersRaw !== null &&
        !Array.isArray(existingServersRaw)
          ? (existingServersRaw as Record<string, unknown>)
          : {};

      const updatedConfig: Record<string, unknown> = {
        ...existingConfig,
        mcpServers: {
          ...existingServers,
          [context.serverName]: context.mcpEntry,
        },
      };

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
