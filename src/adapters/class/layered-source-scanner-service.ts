import path from "node:path";
import type { ArchitectureTechSlug } from "../../domain/model/architecture-tech.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeSpec,
} from "../../domain/model/architecture-diagram.js";
import { filesystemPathService } from "./filesystem-path-service.js";
import {
  IGNORED_SCAN_DIRS,
  MAX_NODES_PER_LAYER,
  SOURCE_FILE_PATTERN,
} from "../model/directory-scan.js";
import { directoryTechService } from "./directory-tech-service.js";

const JS_FILE_EXTENSION_PATTERN = /\.(?:ts|tsx|js|jsx|mjs)$/i;
const JS_IMPORT_PATTERN = /(?:from\s+["']([^"']+)["']|import\s+["']([^"']+)["'])/g;
const RUST_USE_PATTERN = /\buse\s+crate::([a-zA-Z0-9_]+)/g;
const PYTHON_IMPORT_PATTERN = /\bfrom\s+\.?([a-zA-Z0-9_.]+)\s+import\b/g;
const JAVA_IMPORT_PATTERN = /\bimport\s+([a-zA-Z0-9_.]+);/g;
const MAX_JAVA_PACKAGE_DEPTH = 5;

const resolveSourceRoot = async (workspaceRoot: string): Promise<string | null> => {
  const javaMainRoot = path.join(workspaceRoot, "src", "main", "java");
  if (await filesystemPathService.pathExists(javaMainRoot)) {
    let current = javaMainRoot;
    for (let depth = 0; depth < MAX_JAVA_PACKAGE_DEPTH; depth += 1) {
      const entries = (await directoryTechService.listEntriesSafely(current)).filter(
        (entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name),
      );
      if (entries.length === 1 && entries[0] !== undefined) {
        current = path.join(current, entries[0].name);
      } else {
        break;
      }
    }
    return current;
  }

  const srcRoot = path.join(workspaceRoot, "src");
  if (await filesystemPathService.pathExists(srcRoot)) {
    return srcRoot;
  }

  return null;
};

const resolveTargetNodeId = (
  fromFilePath: string,
  importSpecifier: string,
  fileToNodeId: ReadonlyMap<string, string>,
): string | null => {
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
};

const addUniqueEdge = (
  edges: ArchitectureEdgeSpec[],
  seenEdges: Set<string>,
  fromId: string,
  toId: string,
): void => {
  if (fromId === toId) {
    return;
  }
  const edgeKey = `${fromId}->${toId}`;
  if (!seenEdges.has(edgeKey)) {
    seenEdges.add(edgeKey);
    edges.push({ from: fromId, to: toId });
  }
};

const extractPolyglotFileEdges = (
  filePath: string,
  rawContent: string,
  fromNodeId: string,
  fileToNodeId: ReadonlyMap<string, string>,
  layerNameToFirstNodeId: ReadonlyMap<string, string>,
  edges: ArchitectureEdgeSpec[],
  seenEdges: Set<string>,
): void => {
  if (JS_FILE_EXTENSION_PATTERN.test(filePath)) {
    JS_IMPORT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null = JS_IMPORT_PATTERN.exec(rawContent);
    while (match !== null) {
      const specifier = match[1] ?? match[2] ?? "";
      if (specifier.startsWith(".")) {
        const targetNodeId = resolveTargetNodeId(filePath, specifier, fileToNodeId);
        if (targetNodeId !== null) {
          addUniqueEdge(edges, seenEdges, fromNodeId, targetNodeId);
        }
      }
      match = JS_IMPORT_PATTERN.exec(rawContent);
    }
    return;
  }

  if (filePath.endsWith(".rs")) {
    RUST_USE_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null = RUST_USE_PATTERN.exec(rawContent);
    while (match !== null) {
      const targetNodeId = layerNameToFirstNodeId.get((match[1] ?? "").toLowerCase());
      if (targetNodeId !== undefined) {
        addUniqueEdge(edges, seenEdges, fromNodeId, targetNodeId);
      }
      match = RUST_USE_PATTERN.exec(rawContent);
    }
    return;
  }

  if (filePath.endsWith(".py")) {
    PYTHON_IMPORT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null = PYTHON_IMPORT_PATTERN.exec(rawContent);
    while (match !== null) {
      for (const segment of (match[1] ?? "").toLowerCase().split(".")) {
        const targetNodeId = layerNameToFirstNodeId.get(segment);
        if (targetNodeId !== undefined) {
          addUniqueEdge(edges, seenEdges, fromNodeId, targetNodeId);
        }
      }
      match = PYTHON_IMPORT_PATTERN.exec(rawContent);
    }
    return;
  }

  if (filePath.endsWith(".java")) {
    JAVA_IMPORT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null = JAVA_IMPORT_PATTERN.exec(rawContent);
    while (match !== null) {
      for (const segment of (match[1] ?? "").toLowerCase().split(".")) {
        const targetNodeId = layerNameToFirstNodeId.get(segment);
        if (targetNodeId !== undefined) {
          addUniqueEdge(edges, seenEdges, fromNodeId, targetNodeId);
        }
      }
      match = JAVA_IMPORT_PATTERN.exec(rawContent);
    }
  }
};

const scanLayeredSrcWorkspace = async (
  workspaceRoot: string,
  projectName: string,
  rootTech?: ArchitectureTechSlug,
): Promise<ArchitectureDiagramSpec | null> => {
  const srcRoot = await resolveSourceRoot(workspaceRoot);
  if (srcRoot === null) {
    return null;
  }

  const srcEntries = await directoryTechService.listEntriesSafely(srcRoot);
  const layerDirs = srcEntries.filter(
    (entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name),
  );
  if (layerDirs.length === 0) {
    return null;
  }

  const layers: ArchitectureLayerSpec[] = [];
  const nodes: ArchitectureNodeSpec[] = [];
  const fileToNodeId = new Map<string, string>();
  const nodeFilesMap = new Map<string, readonly string[]>();
  const layerNameToFirstNodeId = new Map<string, string>();

  for (const layerDir of layerDirs) {
    const layerKind = directoryTechService.classifyDirectoryKind(layerDir.name);
    const layerPath = path.join(srcRoot, layerDir.name);
    layers.push({
      id: layerDir.name,
      label: directoryTechService.toDisplayLabel(layerDir.name),
      kind: layerKind,
    });

    const children = await directoryTechService.listEntriesSafely(layerPath);
    const representativeItems = children
      .filter(
        (entry) =>
          !IGNORED_SCAN_DIRS.has(entry.name) &&
          (entry.isDirectory() || (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name))),
      )
      .slice(0, MAX_NODES_PER_LAYER);

    for (const item of representativeItems) {
      const itemPath = path.join(layerPath, item.name);
      const baseId = item.name.replace(/\.[a-z0-9]+$/i, "");
      const nodeId = `${layerDir.name}-${baseId}`;
      if (!layerNameToFirstNodeId.has(layerDir.name.toLowerCase())) {
        layerNameToFirstNodeId.set(layerDir.name.toLowerCase(), nodeId);
      }

      nodes.push({
        id: nodeId,
        label: directoryTechService.toDisplayLabel(item.name),
        layerId: layerDir.name,
        kind: layerKind,
        tech: rootTech,
      });

      const itemFiles = item.isDirectory()
        ? await directoryTechService.collectSourceFiles(itemPath, 2)
        : [itemPath];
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
      const rawContent = await directoryTechService.readTextIfExists(filePath);
      if (rawContent !== null) {
        extractPolyglotFileEdges(
          filePath,
          rawContent,
          fromNodeId,
          fileToNodeId,
          layerNameToFirstNodeId,
          edges,
          seenEdges,
        );
      }
    }
  }

  return {
    title: `${projectName} Architecture`,
    layers,
    nodes,
    edges,
  };
};

class LayeredSourceScannerService {
  public scanLayeredSrcWorkspace(
    workspaceRoot: string,
    projectName: string,
    rootTech?: ArchitectureTechSlug,
  ): Promise<ArchitectureDiagramSpec | null> {
    return scanLayeredSrcWorkspace(workspaceRoot, projectName, rootTech);
  }
}

export const layeredSourceScannerService = new LayeredSourceScannerService();
