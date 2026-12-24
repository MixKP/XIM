import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import ts from "typescript";
import { codeMetricsService } from "../src/domain/class/scan/code-metrics-service.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const SRC_ROOT = path.join(PACKAGE_ROOT, "src");
const DOMAIN_ROOT = path.join(SRC_ROOT, "domain");
const ADAPTERS_ROOT = path.join(SRC_ROOT, "adapters");
const CLI_ROOT = path.join(SRC_ROOT, "cli");
const CLI_COMMANDS_ROOT = path.join(CLI_ROOT, "class", "commands");
const CLI_OPTIONS_ROOT = path.join(CLI_ROOT, "class", "options");
const MCP_ROOT = path.join(SRC_ROOT, "mcp");
const KNOWLEDGE_ROOT = path.join(PACKAGE_ROOT, "knowledge");

const MAX_SOURCE_FILE_LINES = 650;
const MAX_FUNCTION_PARAMETERS = 5;
const MAX_CONTROL_FLOW_NESTING = 4;
const MAX_MCCABE_COMPLEXITY = 20;

const ALLOWED_SRC_ROOT_FILES: ReadonlySet<string> = new Set(["main.ts", "index.ts"]);
const ALLOWED_SRC_ROOT_DIRS: ReadonlySet<string> = new Set(["adapters", "cli", "domain", "mcp"]);

const ALLOWED_DOMAIN_ROLE_DIRS: ReadonlySet<string> = new Set([
  "class",
  "interface",
  "model",
  "repository",
]);

const ALLOWED_ADAPTER_ROLE_DIRS: ReadonlySet<string> = new Set([
  "class",
  "interface",
  "model",
  "repository",
]);

const ALLOWED_CLI_ROLE_DIRS: ReadonlySet<string> = new Set(["class", "interface", "model"]);
const ALLOWED_MCP_ROLE_DIRS: ReadonlySet<string> = new Set(["class", "interface", "model"]);

const BANNED_JUNK_DRAWER_FILENAMES: ReadonlySet<string> = new Set([
  "utils.ts",
  "helpers.ts",
  "common.ts",
  "shared.ts",
  "misc.ts",
]);

const EXPECTED_CLI_OPTIONS_FILES: readonly string[] = [
  "arch-options.ts",
  "base-cli-options.ts",
  "commit-options.ts",
  "doctor-options.ts",
  "get-options.ts",
  "init-options.ts",
  "list-options.ts",
  "mcp-options.ts",
  "merge-options.ts",
  "recommend-options.ts",
  "scaffold-options.ts",
  "scan-options.ts",
  "verify-options.ts",
  "worktree-options.ts",
];

const PURE_KEBAB_FILENAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\.ts$/;
const FORBIDDEN_TYPES_FILENAME_PATTERN = /-types\.ts$/;
const RUNTIME_CLASS_DECLARATION_PATTERN = /^\s*(?:export\s+)?(?:abstract\s+)?class\s+/m;
const PRIVATE_SERVICE_CLASS_PATTERN = /^class\s+[A-Z][A-Za-z0-9]*Service\b/m;
const EXPORTED_CLASS_PATTERN = /^export\s+(?:abstract\s+)?class\b/m;
const SINGLETON_SERVICE_EXPORT_PATTERN =
  /^export\s+const\s+[a-z][A-Za-z0-9]*Service\s*=\s*new\s+[A-Z][A-Za-z0-9]*Service\(\);$/m;
const ANY_EXPORT_STATEMENT_PATTERN = /^export\s+/gm;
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
  "owasp",
  "patterns",
  "principles",
  "workflow",
]);

const TOP_LEVEL_FUNCTION_DECLARATION_PATTERN = /^(?:export\s+)?(?:async\s+)?function\s+/m;
const FORBIDDEN_DOMAIN_IMPORT_PATTERN =
  /from\s+["'](?:node:|@modelcontextprotocol\/|[^"']*(?:adapters|cli|mcp)\/|[^"']*\/(?:main|bin|index)\.js["'])/;
const FORBIDDEN_CLI_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:adapters|mcp)\/|[^"']*\/(?:main|bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_MCP_IMPORT_PATTERN =
  /from\s+["'](?:[^"']*(?:adapters|cli)\/|[^"']*\/(?:main|bin|index)\.js["']|node:(?:fs(?:\/promises)?|os|child_process|http)["'])/;
const FORBIDDEN_ADAPTER_IMPORT_PATTERN =
  /from\s+["'](?:@modelcontextprotocol\/|[^"']*(?:cli|mcp)\/|[^"']*\/(?:main|bin|index)\.js["'])/;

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

void describe("Architectural & role-folder conformance (Hexagonal + model/repository/interface/class)", () => {
  void it("organizes each hexagonal layer strictly into model/, repository/, interface/, and class/ folders with zero loose root files", async () => {
    const layerFolderRules: ReadonlyArray<{
      readonly dir: string;
      readonly allowed: ReadonlySet<string>;
      readonly label: string;
    }> = [
      { dir: DOMAIN_ROOT, allowed: ALLOWED_DOMAIN_ROLE_DIRS, label: "src/domain" },
      { dir: ADAPTERS_ROOT, allowed: ALLOWED_ADAPTER_ROLE_DIRS, label: "src/adapters" },
      { dir: CLI_ROOT, allowed: ALLOWED_CLI_ROLE_DIRS, label: "src/cli" },
      { dir: MCP_ROOT, allowed: ALLOWED_MCP_ROLE_DIRS, label: "src/mcp" },
    ];

    for (const rule of layerFolderRules) {
      const entries = await readdir(rule.dir, { withFileTypes: true });
      assert.ok(entries.length > 0, `Expected role folders inside ${rule.label}`);
      for (const entry of entries) {
        assert.equal(
          entry.isDirectory(),
          true,
          `Loose file '${entry.name}' at ${rule.label}/ root must live inside model/, repository/, interface/, or class/`,
        );
        assert.ok(
          rule.allowed.has(entry.name),
          `Unexpected folder '${entry.name}' inside ${rule.label}/`,
        );
      }
    }
  });

  void it("keeps src/ root restricted to main.ts, index.ts, and the 4 hexagonal layers", async () => {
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

  void it("enforces pure dot-free kebab-case.ts filenames, zero -types.ts, zero junk-drawer names, and model/interface purity", async () => {
    const allSourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    for (const filePath of allSourceFiles) {
      const baseName = path.basename(filePath);
      const relPath = path.relative(PACKAGE_ROOT, filePath).replace(/\\/g, "/");

      assert.equal(
        PURE_KEBAB_FILENAME_PATTERN.test(baseName),
        true,
        `${relPath} must use pure single-dot kebab-case.ts without dot-suffixes (.service.ts, .model.ts, .command.ts, etc.)`,
      );
      assert.equal(
        FORBIDDEN_TYPES_FILENAME_PATTERN.test(baseName),
        false,
        `${relPath} must not use vague '-types.ts' naming`,
      );
      assert.equal(
        BANNED_JUNK_DRAWER_FILENAMES.has(baseName),
        false,
        `Junk-drawer filename '${baseName}' is forbidden (${relPath})`,
      );

      if (relPath.includes("/model/") || relPath.includes("/interface/")) {
        const content = await readFile(filePath, "utf8");
        assert.equal(
          RUNTIME_CLASS_DECLARATION_PATTERN.test(content),
          false,
          `${relPath} inside model/ or interface/ must not declare runtime classes`,
        );
      }
    }
  });

  void it("keeps src/domain/ pure (zero node:*, MCP SDK, outer-layer imports, or cli- filenames)", async () => {
    const domainFiles = await collectFilesRecursively(DOMAIN_ROOT, ".ts");
    for (const filePath of domainFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_DOMAIN_IMPORT_PATTERN.test(content),
        false,
        `Domain file '${path.relative(PACKAGE_ROOT, filePath)}' must not import node:*, MCP SDK, or outer layers`,
      );
    }
  });

  void it("keeps src/cli/ (Inbound CLI) isolated from adapters, MCP, composition root, and direct I/O", async () => {
    const cliFiles = await collectFilesRecursively(CLI_ROOT, ".ts");
    for (const filePath of cliFiles) {
      const content = await readFile(filePath, "utf8");
      assert.equal(
        FORBIDDEN_CLI_IMPORT_PATTERN.test(content),
        false,
        `CLI file '${path.relative(PACKAGE_ROOT, filePath)}' must not import adapters/, mcp/, main/index, MCP SDK, or direct fs/os/process/http I/O`,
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
        `MCP file '${path.relative(PACKAGE_ROOT, filePath)}' must not import adapters/, cli/, main/index, or direct fs/os/process/http I/O`,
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
        `Adapter file '${path.relative(PACKAGE_ROOT, filePath)}' must not import Inbound cli/, mcp/, MCP SDK, or main/index`,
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

  void it("keeps every src/cli/class/commands/*-command.ts free of standalone functions and manual index loops", async () => {
    const commandFiles = await collectFilesRecursively(CLI_COMMANDS_ROOT, "-command.ts");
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
    const optionFiles = await collectFilesRecursively(CLI_OPTIONS_ROOT, "-options.ts");
    const optionBaseNames = optionFiles.map((filePath) => path.basename(filePath));
    assert.deepEqual(optionBaseNames, EXPECTED_CLI_OPTIONS_FILES);

    for (const filePath of optionFiles) {
      const content = await readFile(filePath, "utf8");
      const baseName = path.basename(filePath);
      const relPath = path.relative(PACKAGE_ROOT, filePath);

      if (baseName === "base-cli-options.ts") {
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

  void it("hides stateless *-service.ts classes privately and exports only one singleton service object", async () => {
    const allSourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    const statelessServiceFiles = allSourceFiles.filter((filePath) => {
      const baseName = path.basename(filePath);
      return baseName.endsWith("-service.ts") || baseName === "xim-mcp-server.ts";
    });
    assert.ok(
      statelessServiceFiles.length >= 29,
      `Expected at least 29 stateless service files, found ${statelessServiceFiles.length}`,
    );

    for (const filePath of statelessServiceFiles) {
      const content = await readFile(filePath, "utf8");
      const relPath = path.relative(PACKAGE_ROOT, filePath);

      assert.equal(
        PRIVATE_SERVICE_CLASS_PATTERN.test(content),
        true,
        `${relPath} must define a private (non-exported) class <Name>Service`,
      );
      assert.equal(
        EXPORTED_CLASS_PATTERN.test(content),
        false,
        `${relPath} must not export class directly; export only its singleton service object`,
      );
      assert.equal(
        SINGLETON_SERVICE_EXPORT_PATTERN.test(content),
        true,
        `${relPath} must export 'export const <name>Service = new <Name>Service();'`,
      );

      const exportMatches = content.match(ANY_EXPORT_STATEMENT_PATTERN) ?? [];
      assert.equal(
        exportMatches.length,
        1,
        `${relPath} must have strictly 1 export statement (its singleton service object), found ${exportMatches.length}`,
      );
    }
  });

  void it("enforces Phase 3 software metrics (params <= 5, control-flow nesting <= 4, McCabe CC <= 20) across src/", async () => {
    const allSourceFiles = await collectFilesRecursively(SRC_ROOT, ".ts");
    const violations: string[] = [];

    for (const filePath of allSourceFiles) {
      const content = await readFile(filePath, "utf8");
      const relPath = path.relative(PACKAGE_ROOT, filePath);
      const metricViolations = codeMetricsService.analyzeCodeFileMetrics(relPath, content);
      for (const metricViolation of metricViolations) {
        violations.push(
          `${relPath}:${metricViolation.lineNumber ?? 0} [${metricViolation.ruleId}] ${metricViolation.detail}`,
        );
      }
      const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

      const inspectFunction = (
        fnNode:
          | ts.MethodDeclaration
          | ts.ConstructorDeclaration
          | ts.FunctionDeclaration
          | ts.ArrowFunction,
        fnName: string,
      ): void => {
        const lineNumber =
          sourceFile.getLineAndCharacterOfPosition(fnNode.getStart(sourceFile)).line + 1;
        if (fnNode.parameters.length > MAX_FUNCTION_PARAMETERS) {
          violations.push(
            `${relPath}:${lineNumber} (${fnName}) has ${fnNode.parameters.length} parameters (max ${MAX_FUNCTION_PARAMETERS})`,
          );
        }

        let cyclomaticComplexity = 1;
        let maxNesting = 0;

        const walk = (node: ts.Node, depth: number): void => {
          if (
            node !== fnNode &&
            (ts.isFunctionDeclaration(node) ||
              ts.isArrowFunction(node) ||
              ts.isMethodDeclaration(node) ||
              ts.isFunctionExpression(node))
          ) {
            return;
          }

          let nextDepth = depth;
          if (
            ts.isIfStatement(node) ||
            ts.isForStatement(node) ||
            ts.isForInStatement(node) ||
            ts.isForOfStatement(node) ||
            ts.isWhileStatement(node) ||
            ts.isDoStatement(node) ||
            ts.isCaseClause(node) ||
            ts.isCatchClause(node) ||
            ts.isConditionalExpression(node)
          ) {
            cyclomaticComplexity += 1;
          }

          if (
            ts.isIfStatement(node) ||
            ts.isForStatement(node) ||
            ts.isForInStatement(node) ||
            ts.isForOfStatement(node) ||
            ts.isWhileStatement(node) ||
            ts.isDoStatement(node) ||
            ts.isSwitchStatement(node) ||
            ts.isTryStatement(node)
          ) {
            const isElseIf =
              ts.isIfStatement(node) &&
              ts.isIfStatement(node.parent) &&
              node.parent.elseStatement === node;
            if (!isElseIf) {
              nextDepth = depth + 1;
              if (nextDepth > maxNesting) {
                maxNesting = nextDepth;
              }
            }
          }

          if (
            ts.isBinaryExpression(node) &&
            (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
              node.operatorToken.kind === ts.SyntaxKind.BarBarToken)
          ) {
            cyclomaticComplexity += 1;
          }

          ts.forEachChild(node, (child) => walk(child, nextDepth));
        };

        if (fnNode.body !== undefined) {
          walk(fnNode.body, 0);
        }

        if (maxNesting > MAX_CONTROL_FLOW_NESTING) {
          violations.push(
            `${relPath}:${lineNumber} (${fnName}) has control-flow nesting ${maxNesting} (max ${MAX_CONTROL_FLOW_NESTING})`,
          );
        }
        if (cyclomaticComplexity > MAX_MCCABE_COMPLEXITY) {
          violations.push(
            `${relPath}:${lineNumber} (${fnName}) has McCabe CC ${cyclomaticComplexity} (max ${MAX_MCCABE_COMPLEXITY})`,
          );
        }
      };

      const scan = (node: ts.Node): void => {
        if (
          ts.isMethodDeclaration(node) ||
          ts.isConstructorDeclaration(node) ||
          ts.isFunctionDeclaration(node)
        ) {
          const name = node.name !== undefined ? node.name.getText(sourceFile) : "constructor";
          inspectFunction(node, name);
        } else if (ts.isArrowFunction(node) && ts.isVariableDeclaration(node.parent)) {
          inspectFunction(node, node.parent.name.getText(sourceFile));
        }
        ts.forEachChild(node, scan);
      };

      scan(sourceFile);
    }

    assert.deepEqual(violations, []);
  });

  void it("keeps package.json build/prepare/prepack scripts clean and dist/ free of orphaned compiled files", async () => {
    const rawPackageJson = await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8");
    const parsed: unknown = JSON.parse(rawPackageJson);
    assert.ok(typeof parsed === "object" && parsed !== null && "scripts" in parsed);
    assert.ok("name" in parsed && parsed.name === "@mixkp/xim");
    assert.ok(
      "publishConfig" in parsed &&
        typeof parsed.publishConfig === "object" &&
        parsed.publishConfig !== null &&
        "access" in parsed.publishConfig &&
        parsed.publishConfig.access === "public",
    );
    const scriptsCandidate: unknown = parsed.scripts;
    assert.ok(typeof scriptsCandidate === "object" && scriptsCandidate !== null);

    const scriptEntries = Object.entries(scriptsCandidate);
    const scriptMap = new Map<string, string>();
    for (const [key, value] of scriptEntries) {
      if (typeof value === "string") {
        scriptMap.set(key, value);
      }
    }

    assert.ok((scriptMap.get("clean") ?? "").includes("dist"));
    assert.ok((scriptMap.get("build") ?? "").startsWith("npm run clean &&"));
    assert.ok((scriptMap.get("prepare") ?? "").includes("npm run build"));
    assert.equal(scriptMap.get("prepack"), "npm run build");

    const distRoot = path.join(PACKAGE_ROOT, "dist");
    if (existsSync(distRoot)) {
      const compiledJsFiles = await collectFilesRecursively(distRoot, ".js");
      const orphanedFiles: string[] = [];
      for (const compiledFile of compiledJsFiles) {
        const relativeJsPath = path.relative(distRoot, compiledFile);
        const expectedSourcePath = path.join(SRC_ROOT, relativeJsPath.replace(/\.js$/, ".ts"));
        if (!existsSync(expectedSourcePath)) {
          orphanedFiles.push(relativeJsPath.replace(/\\/g, "/"));
        }
      }
      assert.deepEqual(orphanedFiles, []);
    }
  });

  void it("keeps cspell.json valid, sorted, duplicate-free, and excluded from Docker build context", async () => {
    const rawCspell = await readFile(path.join(PACKAGE_ROOT, "cspell.json"), "utf8");
    const parsed: unknown = JSON.parse(rawCspell);
    assert.ok(typeof parsed === "object" && parsed !== null);
    assert.ok("version" in parsed && parsed.version === "0.2");
    assert.ok("language" in parsed && parsed.language === "en");

    assert.ok("ignorePaths" in parsed && Array.isArray(parsed.ignorePaths));
    const ignorePaths: string[] = [];
    for (const item of parsed.ignorePaths) {
      assert.equal(typeof item, "string");
      if (typeof item === "string") {
        ignorePaths.push(item);
      }
    }
    for (const expectedIgnore of ["dist/**", "node_modules/**", "package-lock.json"]) {
      assert.equal(ignorePaths.includes(expectedIgnore), true);
    }

    assert.ok("words" in parsed && Array.isArray(parsed.words) && parsed.words.length > 0);
    const words: string[] = [];
    for (const item of parsed.words) {
      assert.equal(typeof item, "string");
      if (typeof item === "string") {
        assert.match(item, /^[a-z][a-z0-9]*$/);
        words.push(item);
      }
    }

    const uniqueWords = new Set(words);
    assert.equal(uniqueWords.size, words.length);
    const sortedWords = [...words].sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0,
    );
    assert.deepEqual(words, sortedWords);

    for (const requiredWord of [
      "scaffolder",
      "scaffolders",
      "antigravity",
      "drawio",
      "isc2",
      "mixkp",
      "ncsa",
      "owasp",
      "pdpa",
      "worktree",
      "xim",
    ]) {
      assert.equal(uniqueWords.has(requiredWord), true, `Missing required word '${requiredWord}'`);
    }
    assert.equal(uniqueWords.has("craete"), false);
    assert.equal(uniqueWords.has("creat"), false);

    assert.ok(
      "overrides" in parsed && Array.isArray(parsed.overrides) && parsed.overrides.length > 0,
    );
    const firstOverride: unknown = parsed.overrides[0];
    assert.ok(
      typeof firstOverride === "object" &&
        firstOverride !== null &&
        "filename" in firstOverride &&
        firstOverride.filename === "**/tests/**/*.test.ts",
    );

    const rawPackageJson = await readFile(path.join(PACKAGE_ROOT, "package.json"), "utf8");
    const parsedPackageJson: unknown = JSON.parse(rawPackageJson);
    assert.ok(typeof parsedPackageJson === "object" && parsedPackageJson !== null);
    if (
      "dependencies" in parsedPackageJson &&
      typeof parsedPackageJson.dependencies === "object" &&
      parsedPackageJson.dependencies !== null
    ) {
      assert.equal("cspell" in parsedPackageJson.dependencies, false);
    }
    if (
      "devDependencies" in parsedPackageJson &&
      typeof parsedPackageJson.devDependencies === "object" &&
      parsedPackageJson.devDependencies !== null
    ) {
      assert.equal("cspell" in parsedPackageJson.devDependencies, false);
    }

    const dockerignore = await readFile(path.join(PACKAGE_ROOT, ".dockerignore"), "utf8");
    const dockerignoreLines = dockerignore.split(/\r?\n/).map((line) => line.trim());
    assert.equal(dockerignoreLines.includes("cspell.json"), true);
  });

  void it("partitions src/domain/class/ and src/adapters/class/ into 6 acyclic sub-domains with zero loose root files", async () => {
    const allowedSubdomains: ReadonlySet<string> = new Set([
      "architecture",
      "foundation",
      "git",
      "knowledge",
      "scan",
      "workspace",
    ]);
    const allowedSiblingDeps: Readonly<Record<string, ReadonlySet<string>>> = {
      foundation: new Set(),
      architecture: new Set(["foundation"]),
      knowledge: new Set(["foundation"]),
      workspace: new Set(["foundation"]),
      git: new Set(["foundation", "knowledge"]),
      scan: new Set(["foundation", "git", "architecture"]),
    };
    const siblingImportPattern = /from\s+["']\.\.\/([a-z]+)\//g;

    for (const classRoot of [path.join(DOMAIN_ROOT, "class"), path.join(ADAPTERS_ROOT, "class")]) {
      const rootEntries = await readdir(classRoot, { withFileTypes: true });
      for (const entry of rootEntries) {
        assert.equal(
          entry.isDirectory(),
          true,
          `Loose file '${entry.name}' in ${path.relative(PACKAGE_ROOT, classRoot)} must live in a sub-domain folder`,
        );
        assert.equal(
          allowedSubdomains.has(entry.name),
          true,
          `Unexpected sub-domain folder '${entry.name}' in ${path.relative(PACKAGE_ROOT, classRoot)}`,
        );
      }

      const files = await collectFilesRecursively(classRoot, ".ts");
      for (const filePath of files) {
        const relFromClassRoot = path.relative(classRoot, filePath).replace(/\\/g, "/");
        const ownerSubdomain = relFromClassRoot.split("/")[0] ?? "";
        const allowedTargets = allowedSiblingDeps[ownerSubdomain];
        assert.ok(allowedTargets !== undefined, `Missing ADP rule for '${ownerSubdomain}'`);
        const content = await readFile(filePath, "utf8");
        siblingImportPattern.lastIndex = 0;
        let match: RegExpExecArray | null = siblingImportPattern.exec(content);
        while (match !== null) {
          const targetSubdomain = match[1] ?? "";
          if (allowedSubdomains.has(targetSubdomain) && targetSubdomain !== ownerSubdomain) {
            assert.equal(
              allowedTargets.has(targetSubdomain),
              true,
              `ADP violation: '${path.relative(PACKAGE_ROOT, filePath)}' (${ownerSubdomain}) must not import sibling sub-domain '${targetSubdomain}'`,
            );
          }
          match = siblingImportPattern.exec(content);
        }
      }
    }
  });
});
