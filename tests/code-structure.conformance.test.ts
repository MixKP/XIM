import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SRC_ROOT = path.join(PACKAGE_ROOT, "src");
const DOMAIN_ROOT = path.join(SRC_ROOT, "domain");
const ADAPTERS_ROOT = path.join(SRC_ROOT, "adapters");
const CLI_ROOT = path.join(SRC_ROOT, "cli");
const KNOWLEDGE_ROOT = path.join(PACKAGE_ROOT, "knowledge");

const MAX_SOURCE_FILE_LINES = 650;

const ALLOWED_DOMAIN_CAPABILITY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "git",
  "knowledge",
  "scaffold",
  "setup",
  "verification",
]);

const ALLOWED_ADAPTER_CAPABILITY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "git",
  "installers",
  "knowledge",
  "scaffolders",
  "system",
]);

const ALLOWED_KNOWLEDGE_CATEGORY_DIRS: ReadonlySet<string> = new Set([
  "architecture",
  "core",
  "frameworks",
  "languages",
  "patterns",
  "principles",
  "workflow",
]);

const FORBIDDEN_DOMAIN_IMPORT_PATTERN = /from\s+["'](?:node:|@modelcontextprotocol\/)/;
const FORBIDDEN_CLI_IMPORT_PATTERN =
  /from\s+["'](?:[^"']*adapters\/|node:fs(?:\/promises)?|node:os|node:child_process)["']/;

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
          "version.ts",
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

  void it("keeps src/cli/ free of adapter imports and direct filesystem/OS/process I/O", async () => {
    const cliFiles = await collectFilesRecursively(CLI_ROOT, ".ts");
    for (const filePath of cliFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_CLI_IMPORT_PATTERN.test(content),
        false,
        `CLI file '${path.relative(PACKAGE_ROOT, filePath)}' must not import adapters/ or node:fs/os/child_process`,
      );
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
});
