import type { Dirent } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
  ArchitectureRepository,
} from "../domain/architecture-diagram.js";
import { isPlainRecord, pathExists } from "./filesystem-path.js";

const IGNORED_DIRS: ReadonlySet<string> = new Set([
  ".git",
  ".next",
  ".nuxt",
  ".turbo",
  ".venv",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "target",
  "venv",
]);

const SOURCE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|py|go|rs|java)$/i;
const IMPORT_PATH_PATTERN = /(?:from\s+["']([^"']+)["']|import\s+["']([^"']+)["'])/g;
const MAX_NODES_PER_LAYER = 8;

function classifyDirectoryKind(dirName: string): ArchitectureNodeKind {
  const lower = dirName.toLowerCase();
  if (lower === "domain" || lower === "core" || lower === "entities" || lower === "models") {
    return "domain";
  }
  if (
    lower === "adapters" ||
    lower === "infra" ||
    lower === "infrastructure" ||
    lower === "repositories"
  ) {
    return "adapter";
  }
  if (lower === "db" || lower === "database" || lower === "prisma" || lower === "migrations") {
    return "database";
  }
  if (
    lower === "web" ||
    lower === "frontend" ||
    lower === "ui" ||
    lower === "components" ||
    lower === "pages" ||
    lower === "views"
  ) {
    return "frontend";
  }
  if (
    lower === "cli" ||
    lower === "mcp" ||
    lower === "api" ||
    lower === "controllers" ||
    lower === "routes" ||
    lower === "server"
  ) {
    return "api";
  }
  return "module";
}

function toDisplayLabel(rawName: string): string {
  return rawName
    .replace(/\.[a-z0-9]+$/i, "")
    .split(/[-_.]+/)
    .filter((segment) => segment.length > 0)
    .map((segment) => `${(segment[0] ?? "").toUpperCase()}${segment.slice(1)}`)
    .join(" ");
}

async function listEntriesSafely(dirPath: string): Promise<readonly Dirent[]> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    return entries.sort((left, right) => left.name.localeCompare(right.name));
  } catch {
    return [];
  }
}

async function collectSourceFiles(dirPath: string, maxDepth: number): Promise<readonly string[]> {
  if (maxDepth < 0) {
    return [];
  }
  const entries = await listEntriesSafely(dirPath);
  const files: string[] = [];

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectSourceFiles(fullPath, maxDepth - 1);
      files.push(...nested);
    } else if (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

function buildStarterCleanArchitecture(projectName: string): ArchitectureDiagramSpec {
  return {
    title: `${projectName} Architecture`,
    layers: [
      { id: "presentation", label: "Presentation / Entrypoints", kind: "frontend" },
      { id: "application", label: "Application / Use Cases", kind: "api" },
      { id: "domain", label: "Domain Core", kind: "domain" },
      { id: "infrastructure", label: "Infrastructure Adapters", kind: "adapter" },
    ],
    nodes: [
      { id: "web-ui", label: "Web / CLI Interface", layerId: "presentation", kind: "frontend" },
      { id: "use-cases", label: "Application Services", layerId: "application", kind: "api" },
      { id: "domain-model", label: "Domain Entities & Ports", layerId: "domain", kind: "domain" },
      {
        id: "persistence",
        label: "Database / External Adapters",
        layerId: "infrastructure",
        kind: "adapter",
      },
    ],
    edges: [
      { from: "web-ui", to: "use-cases", label: "invokes" },
      { from: "use-cases", to: "domain-model", label: "uses ports" },
      { from: "persistence", to: "domain-model", label: "implements ports" },
    ],
  };
}

export class WorkspaceArchitectureRepository implements ArchitectureRepository {
  public async saveDiagramXml(filePath: string, xml: string): Promise<void> {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, xml, "utf8");
  }

  public async readDiagramXml(filePath: string): Promise<string | null> {
    if (!(await pathExists(filePath))) {
      return null;
    }
    return readFile(filePath, "utf8");
  }

  public async scanWorkspaceArchitecture(workspaceRoot: string): Promise<ArchitectureDiagramSpec> {
    const resolvedRoot = path.resolve(workspaceRoot);
    const projectName = path.basename(resolvedRoot) || "Project";

    const monorepoSpec = await this.tryScanMonorepoWorkspace(resolvedRoot, projectName);
    if (monorepoSpec !== null) {
      return monorepoSpec;
    }

    const layeredSrcSpec = await this.tryScanLayeredSrcWorkspace(resolvedRoot, projectName);
    if (layeredSrcSpec !== null) {
      return layeredSrcSpec;
    }

    return buildStarterCleanArchitecture(projectName);
  }

  private async tryScanMonorepoWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    const containerDefs: ReadonlyArray<{
      readonly dirName: string;
      readonly label: string;
      readonly kind: ArchitectureNodeKind;
    }> = [
      { dirName: "apps", label: "Applications", kind: "frontend" },
      { dirName: "services", label: "Backend Services", kind: "api" },
      { dirName: "packages", label: "Shared Packages", kind: "domain" },
      { dirName: "libs", label: "Shared Libraries", kind: "domain" },
    ];

    const layers: ArchitectureLayerSpec[] = [];
    const nodes: ArchitectureNodeSpec[] = [];
    const packageNameToNodeId = new Map<string, string>();
    const nodeDepsMap = new Map<string, readonly string[]>();

    for (const container of containerDefs) {
      const containerPath = path.join(workspaceRoot, container.dirName);
      if (!(await pathExists(containerPath))) {
        continue;
      }
      const memberEntries = (await listEntriesSafely(containerPath)).filter(
        (entry) => entry.isDirectory() && !IGNORED_DIRS.has(entry.name),
      );
      if (memberEntries.length === 0) {
        continue;
      }

      layers.push({ id: container.dirName, label: container.label, kind: container.kind });

      for (const member of memberEntries.slice(0, MAX_NODES_PER_LAYER)) {
        const memberDir = path.join(containerPath, member.name);
        const nodeId = `${container.dirName}-${member.name}`;
        const inferredKind =
          container.dirName === "apps" ? classifyDirectoryKind(member.name) : container.kind;

        nodes.push({
          id: nodeId,
          label: `${container.dirName}/${member.name}`,
          layerId: container.dirName,
          kind: inferredKind,
        });

        const pkgInfo = await this.readPackageDeps(memberDir);
        if (pkgInfo !== null) {
          if (pkgInfo.packageName !== null) {
            packageNameToNodeId.set(pkgInfo.packageName, nodeId);
          }
          nodeDepsMap.set(nodeId, pkgInfo.dependencies);
        }
      }
    }

    if (nodes.length === 0) {
      return null;
    }

    const edges: ArchitectureEdgeSpec[] = [];
    const seenEdges = new Set<string>();
    for (const [fromId, depNames] of nodeDepsMap.entries()) {
      for (const depName of depNames) {
        const toId = packageNameToNodeId.get(depName);
        if (toId !== undefined && toId !== fromId) {
          const edgeKey = `${fromId}->${toId}`;
          if (!seenEdges.has(edgeKey)) {
            seenEdges.add(edgeKey);
            edges.push({ from: fromId, to: toId, label: "depends on" });
          }
        }
      }
    }

    return {
      title: `${projectName} Workspace Architecture`,
      layers,
      nodes,
      edges,
    };
  }

  private async tryScanLayeredSrcWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    const srcRoot = path.join(workspaceRoot, "src");
    if (!(await pathExists(srcRoot))) {
      return null;
    }

    const srcEntries = await listEntriesSafely(srcRoot);
    const layerDirs = srcEntries.filter(
      (entry) => entry.isDirectory() && !IGNORED_DIRS.has(entry.name),
    );
    if (layerDirs.length === 0) {
      return null;
    }

    const layers: ArchitectureLayerSpec[] = [];
    const nodes: ArchitectureNodeSpec[] = [];
    const fileToNodeId = new Map<string, string>();
    const nodeFilesMap = new Map<string, readonly string[]>();

    for (const layerDir of layerDirs) {
      const layerKind = classifyDirectoryKind(layerDir.name);
      const layerPath = path.join(srcRoot, layerDir.name);
      layers.push({
        id: layerDir.name,
        label: toDisplayLabel(layerDir.name),
        kind: layerKind,
      });

      const children = await listEntriesSafely(layerPath);
      const representativeItems = children
        .filter(
          (entry) =>
            !IGNORED_DIRS.has(entry.name) &&
            (entry.isDirectory() || (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name))),
        )
        .slice(0, MAX_NODES_PER_LAYER);

      for (const item of representativeItems) {
        const itemPath = path.join(layerPath, item.name);
        const baseId = item.name.replace(/\.[a-z0-9]+$/i, "");
        const nodeId = `${layerDir.name}-${baseId}`;
        nodes.push({
          id: nodeId,
          label: toDisplayLabel(item.name),
          layerId: layerDir.name,
          kind: layerKind,
        });

        const itemFiles = item.isDirectory() ? await collectSourceFiles(itemPath, 2) : [itemPath];
        nodeFilesMap.set(nodeId, itemFiles);
        for (const filePath of itemFiles) {
          fileToNodeId.set(path.resolve(filePath), nodeId);
        }
      }
    }

    if (nodes.length === 0) {
      return null;
    }

    const edges: ArchitectureEdgeSpec[] = [];
    const seenEdges = new Set<string>();

    for (const [fromNodeId, files] of nodeFilesMap.entries()) {
      for (const filePath of files) {
        let rawContent: string;
        try {
          rawContent = await readFile(filePath, "utf8");
        } catch {
          continue;
        }

        IMPORT_PATH_PATTERN.lastIndex = 0;
        let match: RegExpExecArray | null = IMPORT_PATH_PATTERN.exec(rawContent);
        while (match !== null) {
          const specifier = match[1] ?? match[2] ?? "";
          if (specifier.startsWith(".")) {
            const targetNodeId = this.resolveTargetNodeId(filePath, specifier, fileToNodeId);
            if (targetNodeId !== null && targetNodeId !== fromNodeId) {
              const edgeKey = `${fromNodeId}->${targetNodeId}`;
              if (!seenEdges.has(edgeKey)) {
                seenEdges.add(edgeKey);
                edges.push({ from: fromNodeId, to: targetNodeId });
              }
            }
          }
          match = IMPORT_PATH_PATTERN.exec(rawContent);
        }
      }
    }

    return {
      title: `${projectName} Architecture`,
      layers,
      nodes,
      edges,
    };
  }

  private resolveTargetNodeId(
    fromFilePath: string,
    importSpecifier: string,
    fileToNodeId: ReadonlyMap<string, string>,
  ): string | null {
    const baseDir = path.dirname(fromFilePath);
    const withoutJsExt = importSpecifier.replace(/\.js$/i, "");
    const candidates = [
      path.resolve(baseDir, importSpecifier),
      path.resolve(baseDir, `${withoutJsExt}.ts`),
      path.resolve(baseDir, `${withoutJsExt}.tsx`),
      path.resolve(baseDir, withoutJsExt, "index.ts"),
    ];

    for (const candidate of candidates) {
      const matched = fileToNodeId.get(candidate);
      if (matched !== undefined) {
        return matched;
      }
    }
    return null;
  }

  private async readPackageDeps(dirPath: string): Promise<{
    readonly packageName: string | null;
    readonly dependencies: readonly string[];
  } | null> {
    const pkgPath = path.join(dirPath, "package.json");
    if (!(await pathExists(pkgPath))) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(await readFile(pkgPath, "utf8"));
      if (!isPlainRecord(parsed)) {
        return null;
      }
      const packageName = typeof parsed["name"] === "string" ? parsed["name"] : null;
      const deps: string[] = [];
      for (const sectionName of ["dependencies", "devDependencies", "peerDependencies"]) {
        const section = parsed[sectionName];
        if (isPlainRecord(section)) {
          deps.push(...Object.keys(section));
        }
      }
      return { packageName, dependencies: deps };
    } catch {
      return null;
    }
  }
}
