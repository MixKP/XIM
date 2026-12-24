import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { AntigravityPluginInstallerStrategy } from "../src/adapters/class/workspace/antigravity-plugin-installer-strategy.js";
import { ClientInstallerRegistry } from "../src/adapters/class/workspace/client-installer-registry.js";
import { McpAndSkillInstallerStrategy } from "../src/adapters/class/workspace/mcp-and-skill-installer-strategy.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import { InitCommand } from "../src/cli/class/commands/init-command.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

async function exists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

void describe("InitCommand", () => {
  void it("installs Antigravity project plugin and preserves existing mcpServers in mcp-and-skill targets", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-init-workspace-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-init-home-"));

    try {
      const existingMcpPath = path.join(tempWorkspace, ".mcp.json");
      await writeFile(
        existingMcpPath,
        JSON.stringify(
          {
            mcpServers: {
              "ui-skills": {
                url: "https://www.ui-skills.com/mcp",
              },
            },
          },
          null,
          2,
        ),
        "utf8",
      );

      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([
        "--scope",
        "project",
        "--target",
        "antigravity,claude-code",
      ]);
      assert.equal(exitCode, 0);

      const pluginManifestPath = path.join(
        tempWorkspace,
        ".agents",
        "plugins",
        "xim",
        "plugin.json",
      );
      const pluginSkillPath = path.join(
        tempWorkspace,
        ".agents",
        "plugins",
        "xim",
        "skills",
        "xim",
        "SKILL.md",
      );
      assert.equal(await exists(pluginManifestPath), true);
      assert.equal(await exists(pluginSkillPath), true);

      const mergedMcpJson = await filesystemPathService.readValidatedJsonObject(existingMcpPath);
      const serversRaw = mergedMcpJson["mcpServers"];
      assert.ok(filesystemPathService.isPlainRecord(serversRaw));
      assert.ok(serversRaw["ui-skills"]);
      assert.ok(serversRaw["xim"]);

      const claudeSkillPath = path.join(tempWorkspace, ".claude", "skills", "xim", "SKILL.md");
      assert.equal(await exists(claudeSkillPath), true);

      const pluginRulePath = path.join(
        tempWorkspace,
        ".agents",
        "plugins",
        "xim",
        "rules",
        "AGENTS.md",
      );
      assert.equal(await exists(pluginRulePath), true);
      const pluginRuleContent = await readFile(pluginRulePath, "utf8");
      assert.match(pluginRuleContent, /xim_recommend_pattern/);
      assert.match(pluginRuleContent, /xim_verify_changes/);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("supports portable --mode npx override and windsurf target installs", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-init-portable-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-init-portable-home-"));

    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([
        "--scope",
        "project",
        "--target",
        "claude-code,windsurf",
        "--mode",
        "npx",
      ]);
      assert.equal(exitCode, 0);

      const claudeMcpJson = await filesystemPathService.readValidatedJsonObject(
        path.join(tempWorkspace, ".mcp.json"),
      );
      const claudeServers = claudeMcpJson["mcpServers"];
      assert.ok(filesystemPathService.isPlainRecord(claudeServers));
      const ximEntry = claudeServers["xim"];
      assert.ok(filesystemPathService.isPlainRecord(ximEntry));
      assert.equal(ximEntry["command"], "npx");
      assert.deepEqual(ximEntry["args"], ["-y", "@mixkp/xim", "mcp"]);

      const windsurfMcpPath = path.join(tempWorkspace, ".windsurf", "mcp_config.json");
      const windsurfSkillPath = path.join(tempWorkspace, ".windsurf", "skills", "xim", "SKILL.md");
      assert.equal(await exists(windsurfMcpPath), true);
      assert.equal(await exists(windsurfSkillPath), true);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("does not write files during --dry-run", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-init-dryrun-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-init-dryrun-home-"));

    try {
      await mkdir(tempWorkspace, { recursive: true });
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([
        "--dry-run",
        "--scope",
        "project",
        "--target",
        "antigravity,cursor",
      ]);
      assert.equal(exitCode, 0);

      assert.equal(
        await exists(path.join(tempWorkspace, ".agents", "plugins", "xim", "plugin.json")),
        false,
      );
      assert.equal(await exists(path.join(tempWorkspace, ".cursor", "mcp.json")), false);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("fails fast on malformed existing MCP JSON without overwriting the file", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-init-malformed-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-init-malformed-home-"));

    try {
      const brokenMcpPath = path.join(tempWorkspace, ".mcp.json");
      const brokenContent = "{ invalid json, }";
      await writeFile(brokenMcpPath, brokenContent, "utf8");

      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute(["--scope", "project", "--target", "claude-code"]);
      assert.equal(exitCode, 1);
      assert.equal(await readFile(brokenMcpPath, "utf8"), brokenContent);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });

  void it("validates all targets upfront so invalid targets prevent partial writes", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-init-prevalidate-"));
    const tempHome = await mkdtemp(path.join(os.tmpdir(), "xim-init-prevalidate-home-"));

    try {
      const configLoader = new JsonConfigLoader(PACKAGE_ROOT, tempHome);
      const installerRegistry = new ClientInstallerRegistry([
        new McpAndSkillInstallerStrategy(),
        new AntigravityPluginInstallerStrategy(),
      ]);

      const initCommand = new InitCommand({
        packageRoot: PACKAGE_ROOT,
        configLoader,
        installerRegistry,
        workspaceRoot: tempWorkspace,
        homeDir: tempHome,
      });

      const exitCode = await initCommand.execute([
        "--scope",
        "project",
        "--target",
        "antigravity,nonexistent-client",
      ]);
      assert.equal(exitCode, 1);
      assert.equal(
        await exists(path.join(tempWorkspace, ".agents", "plugins", "xim", "plugin.json")),
        false,
      );
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
      await rm(tempHome, { recursive: true, force: true });
    }
  });
});
