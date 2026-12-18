import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SRC_ROOT = path.join(PACKAGE_ROOT, "src");
const DOMAIN_ROOT = path.join(SRC_ROOT, "domain");
const ADAPTERS_ROOT = path.join(SRC_ROOT, "adapters");
const CLI_ROOT = path.join(SRC_ROOT, "cli");
const CLI_COMMANDS_ROOT = path.join(CLI_ROOT, "commands");
const CLI_OPTIONS_ROOT = path.join(CLI_ROOT, "options");
const MCP_ROOT = path.join(SRC_ROOT, "mcp");
const KNOWLEDGE_ROOT = path.join(PACKAGE_ROOT, "knowledge");

const MAX_SOURCE_FILE_LINES = 650;

const ALLOWED_SRC_ROOT_FILES: ReadonlySet<string> = new Set(["bin.ts", "index.ts"]);
const ALLOWED_SRC_ROOT_DIRS: ReadonlySet<string> = new Set(["adapters", "cli", "domain", "mcp"]);

const ALLOWED_DOMAIN_CAPABILITY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "git",
  "knowledge",
  "scaffold",
  "setup",
  "shared",
  "verification",
]);

const ALLOWED_ADAPTER_CAPABILITY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "git",
  "installers",
  "knowledge",
  "scaffolders",
  "shared",
  "system",
]);

const BANNED_JUNK_DRAWER_FILENAMES: ReadonlySet<string> = new Set([
  "utils.ts",
  "helpers.ts",
  "common.ts",
  "shared.ts",
  "misc.ts",
]);

const EXPECTED_CLI_OPTIONS_FILES: readonly string[] = [
  "arch.options.ts",
  "base-cli.options.ts",
  "commit.options.ts",
  "doctor.options.ts",
  "get.options.ts",
  "init.options.ts",
  "list.options.ts",
  "mcp.options.ts",
  "merge.options.ts",
  "recommend.options.ts",
  "scaffold.options.ts",
  "verify.options.ts",
  "worktree.options.ts",
];

const STANDALONE_FUNCTION_PATTERN = /^function\s+/m;
const MANUAL_INDEX_LOOP_PATTERN = /for\s*\(\s*let\s+index\b/;
const ABSTRACT_BASE_OPTIONS_PATTERN = /export\s+abstract\s+class\s+BaseCliOptions\b/;
const EXTENDS_BASE_OPTIONS_PATTERN =
  /export\s+class\s+[A-Z][A-Za-z0-9]*Options\s+extends\s+BaseCliOptions\b/;
const PUBLIC_STATIC_FROM_ARGS_PATTERN = /public\s+static\s+fromArgs\s*\(/;
const CLASSIC_GETTER_METHOD_PATTERN = /public\s+get[A-Z][A-Za-z0-9]*\s*\(/;
const CLASSIC_SETTER_METHOD_PATTERN = /public\s+set[A-Z][A-Za-z0-9]*\s*\(/;
const PROPERTY_ACCESSOR_PATTERN = /\bpublic\s+(?:get|set)\s+[a-z]/;
const JS_HASH_PRIVATE_PATTERN =
  /\bthis\.#[a-zA-Z]|^\s+(?:readonly\s+)?#[a-zA-Z][A-Za-z0-9]*\s*[:=(]/m;

const ALLOWED_KNOWLEDGE_CATEGORY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "core",
  "frameworks",
  "languages",
  "patterns",
  "principles",
  "workflow",
]);

const FORBIDDEN_TYPES_FILENAME_PATTERN = /(?:-types|\.types)\.ts$/;
const ALLOWED_DOMAIN_ROLE_SUFFIX_PATTERN = /\.(?:model|repository|service)\.ts$/;
const ALLOWED_ADAPTER_ROLE_SUFFIX_PATTERN = /\.(?:model|repository|adapter|service)\.ts$/;
const ALLOWED_CLI_ROLE_SUFFIX_PATTERN = /\.(?:model|router|command|options|service)\.ts$/;
const ALLOWED_MCP_ROLE_SUFFIX_PATTERN = /\.(?:model|server|tool|service)\.ts$/;

const TOP_LEVEL_FUNCTION_DECLARATION_PATTERN = /^(?:export\s+)?(?:async\s+)?function\s+/m;
const FORBIDDEN_DOMAIN_IMPORT_PATTERN =
  /from\s+["'](?:node:|@modelcontextprotocol\/|[^"']*(?:adapters|cli|mcp)\/|[^"']*\/(?:bin|index)\.js["'])/;
const FORBIDDEN_CLI_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:adapters|mcp)\/|[^"']*\/(?:bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_MCP_IMPORT_PATTERN =
  /from\s+["'](?:[^"']*(?:adapters|cli)\/|[^"']*\/(?:bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_ADAPTER_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:cli|mcp)\/|[^"']*\/(?:bin|index)\.js["'])/;

async function collectFilesRecursively(
  dirPath: string,
  extension: string,
): Promise<readonly string[]> {
  const entries = await readdir(dirPath, { withFileTypes: true });
  const collected: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectFilesRecursively(fullPath, extension);
      collected.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith(extension)) {
      collected.push(fullPath);
    }
  }

  return collected.sort((left, right) => left.localeCompare(right));
}

void describe("Architectural & file organization conformance (Option A)", () => {
  void it("organizes src/domain/ by capability with zero node/MCP imports and zero cli- filenames", async () => {
    const rootEntries = await readdir(DOMAIN_ROOT, { withFileTypes: true });
    for (const entry of rootEntries) {
      if (entry.isFile()) {
        assert.equal(
          entry.name,
          "version.model.ts",
          `Unexpected loose file in src/domain/: ${entry.name}`,
        );
      } else if (entry.isDirectory()) {
        assert.ok(
          ALLOWED_DOMAIN_CAPABILITY_DIRS.has(entry.name),
          `Unexpected domain folder: ${entry.name}`,
        );
      }
    }

    const domainFiles = await collectFilesRecursively(DOMAIN_ROOT, ".ts");
    for (const filePath of domainFiles) {
      const baseName = path.basename(filePath);
      assert.equal(
        baseName.startsWith("cli-"),
        false,
        `Domain file '${baseName}' must not carry CLI delivery naming`,
      );
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_DOMAIN_IMPORT_PATTERN.test(content),
        false,
        `Domain file '${path.relative(PACKAGE_ROOT, filePath)}' must not import node:* or MCP SDK`,
      );
    }
  });

  void it("organizes src/adapters/ by capability with zero loose root files", async () => {
    const rootEntries = await readdir(ADAPTERS_ROOT, { withFileTypes: true });
    for (const entry of rootEntries) {
      assert.equal(
        entry.isDirectory(),
        true,
        `Loose file '${entry.name}' at src/adapters/ root must live in a capability subfolder`,
      );
      assert.ok(
        ALLOWED_ADAPTER_CAPABILITY_DIRS.has(entry.name),
        `Unexpected adapters subfolder: ${entry.name}`,
      );
    }
  });

  void it("keeps src/ root restricted to bin.ts, index.ts, and the 4 hexagonal layers", async () => {
    const rootEntries = await readdir(SRC_ROOT, { withFileTypes: true });
    for (const entry of rootEntries) {
      if (entry.isFile()) {
        assert.ok(
          ALLOWED_SRC_ROOT_FILES.has(entry.name),
          `Unexpected file at src/ root: ${entry.name}`,
        );
      } else if (entry.isDirectory()) {
        assert.ok(
          ALLOWED_SRC_ROOT_DIRS.has(entry.name),
          `Unexpected directory at src/ root: ${entry.name}`,
        );
      }
    }
  });

  void it("keeps src/cli/ (Inbound CLI) isolated from adapters, MCP, composition root, and direct I/O", async () => {
    const cliFiles = await collectFilesRecursively(CLI_ROOT, ".ts");
    for (const filePath of cliFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_CLI_IMPORT_PATTERN.test(content),
        false,
        `CLI file '${path.relative(PACKAGE_ROOT, filePath)}' must not import adapters/, mcp/, bin/index, MCP SDK, or direct fs/os/process/http I/O`,
      );
    }
  });

  void it("keeps src/mcp/ (Inbound MCP) isolated from adapters, CLI, composition root, and direct I/O", async () => {
    const mcpFiles = await collectFilesRecursively(MCP_ROOT, ".ts");
    for (const filePath of mcpFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_MCP_IMPORT_PATTERN.test(content),
        false,
        `MCP file '${path.relative(PACKAGE_ROOT, filePath)}' must not import adapters/, cli/, bin/index, or direct fs/os/process/http I/O`,
      );
    }
  });

  void it("keeps src/adapters/ (Outbound Driven) isolated from Inbound CLI/MCP and composition root", async () => {
    const adapterFiles = await collectFilesRecursively(ADAPTERS_ROOT, ".ts");
    for (const filePath of adapterFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_ADAPTER_IMPORT_PATTERN.test(content),
        false,
        `Adapter file '${path.relative(PACKAGE_ROOT, filePath)}' must not import Inbound cli/, mcp/, MCP SDK, or bin/index`,
      );
    }
  });

  void it("uses modern arrow functions for all standalone top-level functions across src/", async () => {
    const sourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    for (const filePath of sourceFiles) {
      const content = await readFile(filePath, "utf8");
      const relPath = path.relative(PACKAGE_ROOT, filePath);
      assert.equal(
        TOP_LEVEL_FUNCTION_DECLARATION_PATTERN.test(content),
        false,
        `${relPath} must use modern const arrow functions instead of top-level function declarations`,
      );
    }
  });

  void it("enforces Java-style role suffixes (.model, .repository, .service, .adapter, .command, .options, .router, .tool, .server) and forbids -types.ts across src/", async () => {
    const allSourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    for (const filePath of allSourceFiles) {
      const baseName = path.basename(filePath);
      const relPath = path.relative(PACKAGE_ROOT, filePath);
      assert.equal(
        FORBIDDEN_TYPES_FILENAME_PATTERN.test(baseName),
        false,
        `${relPath} must not use vague '-types.ts' naming; use '.model.ts' or '.repository.ts'`,
      );
    }

    const layerSuffixRules: ReadonlyArray<{
      readonly dir: string;
      readonly pattern: RegExp;
      readonly label: string;
    }> = [
      { dir: DOMAIN_ROOT, pattern: ALLOWED_DOMAIN_ROLE_SUFFIX_PATTERN, label: "src/domain" },
      { dir: ADAPTERS_ROOT, pattern: ALLOWED_ADAPTER_ROLE_SUFFIX_PATTERN, label: "src/adapters" },
      { dir: CLI_ROOT, pattern: ALLOWED_CLI_ROLE_SUFFIX_PATTERN, label: "src/cli" },
      { dir: MCP_ROOT, pattern: ALLOWED_MCP_ROLE_SUFFIX_PATTERN, label: "src/mcp" },
    ];

    for (const rule of layerSuffixRules) {
      const files = await collectFilesRecursively(rule.dir, ".ts");
      for (const filePath of files) {
        const baseName = path.basename(filePath);
        const relPath = path.relative(PACKAGE_ROOT, filePath);
        assert.equal(
          rule.pattern.test(baseName),
          true,
          `${relPath} in ${rule.label} must use an explicit role suffix matching ${rule.pattern.source}`,
        );
      }
    }
  });

  void it("enforces SRP file size ceiling (<= 650 lines) across src/", async () => {
    const sourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    for (const filePath of sourceFiles) {
      const content = await readFile(filePath, "utf8");
      const lineCount = content.split(/\r?\n/).length;
      assert.ok(
        lineCount <= MAX_SOURCE_FILE_LINES,
        `${path.relative(PACKAGE_ROOT, filePath)} has ${lineCount} lines (max ${MAX_SOURCE_FILE_LINES})`,
      );
    }
  });

  void it("organizes knowledge/ into categorized subfolders with zero loose root playbooks", async () => {
    const rootEntries = await readdir(KNOWLEDGE_ROOT, { withFileTypes: true });
    for (const entry of rootEntries) {
      assert.equal(
        entry.isDirectory(),
        true,
        `Loose playbook '${entry.name}' at knowledge/ root must live in a category subfolder`,
      );
      assert.ok(
        ALLOWED_KNOWLEDGE_CATEGORY_DIRS.has(entry.name),
        `Unexpected knowledge category folder: ${entry.name}`,
      );
    }
  });

  void it("forbids junk-drawer filenames inside domain, adapter, and cli shared folders", async () => {
    const sharedDirs = [
      path.join(DOMAIN_ROOT, "shared"),
      path.join(ADAPTERS_ROOT, "shared"),
      path.join(CLI_ROOT, "shared"),
    ];

    for (const sharedDir of sharedDirs) {
      const sharedFiles = await collectFilesRecursively(sharedDir, ".ts");
      assert.ok(
        sharedFiles.length > 0,
        `Expected at least one responsibility-named module in ${path.relative(PACKAGE_ROOT, sharedDir)}`,
      );
      for (const filePath of sharedFiles) {
        const baseName = path.basename(filePath);
        assert.equal(
          BANNED_JUNK_DRAWER_FILENAMES.has(baseName),
          false,
          `Junk-drawer filename '${baseName}' is forbidden in ${path.relative(PACKAGE_ROOT, sharedDir)}`,
        );
      }
    }
  });

  void it("keeps every src/cli/commands/*.command.ts free of standalone functions and manual index loops", async () => {
    const commandFiles = await collectFilesRecursively(CLI_COMMANDS_ROOT, ".command.ts");
    assert.ok(
      commandFiles.length >= 12,
      `Expected at least 12 command files, found ${commandFiles.length}`,
    );

    for (const filePath of commandFiles) {
      const content = await readFile(filePath, "utf8");
      const relPath = path.relative(PACKAGE_ROOT, filePath);
      assert.equal(
        STANDALONE_FUNCTION_PATTERN.test(content),
        false,
        `${relPath} must not contain standalone function declarations`,
      );
      assert.equal(
        MANUAL_INDEX_LOOP_PATTERN.test(content),
        false,
        `${relPath} must not contain manual for (let index ...) flag parsing loops`,
      );
    }
  });

  void it("defines BaseCliOptions and 12 TypeScript OOP CLI Options classes with getX/setX methods and zero #private syntax", async () => {
    const optionFiles = await collectFilesRecursively(CLI_OPTIONS_ROOT, ".options.ts");
    const optionBaseNames = optionFiles.map((filePath) => path.basename(filePath));
    assert.deepEqual(optionBaseNames, EXPECTED_CLI_OPTIONS_FILES);

    for (const filePath of optionFiles) {
      const content = await readFile(filePath, "utf8");
      const baseName = path.basename(filePath);
      const relPath = path.relative(PACKAGE_ROOT, filePath);

      if (baseName === "base-cli.options.ts") {
        assert.equal(
          ABSTRACT_BASE_OPTIONS_PATTERN.test(content),
          true,
          `${relPath} must export abstract class BaseCliOptions`,
        );
        continue;
      }

      assert.equal(
        EXTENDS_BASE_OPTIONS_PATTERN.test(content),
        true,
        `${relPath} must export a <Name>Options class extending BaseCliOptions`,
      );
      assert.equal(
        PUBLIC_STATIC_FROM_ARGS_PATTERN.test(content),
        true,
        `${relPath} must define public static fromArgs(...)`,
      );
      assert.equal(
        CLASSIC_GETTER_METHOD_PATTERN.test(content),
        true,
        `${relPath} must expose classic OOP public getX() methods`,
      );
      assert.equal(
        CLASSIC_SETTER_METHOD_PATTERN.test(content),
        true,
        `${relPath} must expose classic OOP public setX() methods`,
      );
      assert.equal(
        PROPERTY_ACCESSOR_PATTERN.test(content),
        false,
        `${relPath} must use classic getX()/setX() methods instead of get/set property accessors`,
      );
    }

    const allSourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    for (const filePath of allSourceFiles) {
      const content = await readFile(filePath, "utf8");
      const relPath = path.relative(PACKAGE_ROOT, filePath);
      assert.equal(
        JS_HASH_PRIVATE_PATTERN.test(content),
        false,
        `${relPath} must use TypeScript private/protected modifiers instead of JS #private syntax`,
      );
    }
  });
});
