import path from "node:path";
import type { ArchitectureTechSlug } from "../../../domain/model/architecture-tech.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../../domain/model/architecture-diagram.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";
import {
  IGNORED_SCAN_DIRS,
  MAX_NODES_PER_LAYER,
  SOURCE_FILE_PATTERN,
} from "../../model/directory-scan.js";
import { directoryTechService } from "./directory-tech-service.js";

const JS_FILE_EXTENSION_PATTERN = /\.(?:ts|tsx|js|jsx|mjs)$/i;
const JS_IMPORT_PATTERN = /(?:from\s+["']([^"']+)["']|import\s+["']([^"']+)["'])/g;
const RUST_USE_PATTERN = /\buse\s+crate::([a-zA-Z0-9_]+)/g;
const PYTHON_IMPORT_PATTERN = /\bfrom\s+\.?([a-zA-Z0-9_.]+)\s+import\b/g;
const JAVA_IMPORT_PATTERN = /\bimport\s+([a-zA-Z0-9_.]+);/g;
const MAX_JAVA_PACKAGE_DEPTH = 5;
const ROLE_SUBFOLDER_NAMES: ReadonlySet<string> = new Set([
  "model",
  "models",
  "repository",
  "repositories",
  "interface",
  "interfaces",
  "class",
  "classes",
]);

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

interface PolyglotEdgeScanContext {
  readonly fileToNodeId: ReadonlyMap<string, string>;
  readonly layerNameToFirstNodeId: ReadonlyMap<string, string>;
  readonly edges: ArchitectureEdgeSpec[];
  readonly seenEdges: Set<string>;
}

const extractDottedImportEdges = (
  rawContent: string,
  pattern: RegExp,
  fromNodeId: string,
  context: PolyglotEdgeScanContext,
): void => {
  pattern.lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(rawContent);
  while (match !== null) {
    for (const segment of (match[1] ?? "").toLowerCase().split(".")) {
      const targetNodeId = context.layerNameToFirstNodeId.get(segment);
      if (targetNodeId !== undefined) {
        addUniqueEdge(context.edges, context.seenEdges, fromNodeId, targetNodeId);
      }
    }
    match = pattern.exec(rawContent);
  }
};

interface LayeredWorkspaceAccumulator {
  readonly layers: ArchitectureLayerSpec[];
  readonly nodes: ArchitectureNodeSpec[];
  readonly fileToNodeId: Map<string, string>;
  readonly nodeFilesMap: Map<string, readonly string[]>;
  readonly layerNameToFirstNodeId: Map<string, string>;
}

const extractJsImportEdges = (
  filePath: string,
  rawContent: string,
  fromNodeId: string,
  context: PolyglotEdgeScanContext,
): void => {
  JS_IMPORT_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = JS_IMPORT_PATTERN.exec(rawContent);
  while (match !== null) {
    const specifier = match[1] ?? match[2] ?? "";
    if (specifier.startsWith(".")) {
      const targetNodeId = resolveTargetNodeId(filePath, specifier, context.fileToNodeId);
      if (targetNodeId !== null) {
        addUniqueEdge(context.edges, context.seenEdges, fromNodeId, targetNodeId);
      }
    }
    match = JS_IMPORT_PATTERN.exec(rawContent);
  }
};

const extractRustUseEdges = (
  rawContent: string,
  fromNodeId: string,
  context: PolyglotEdgeScanContext,
): void => {
  RUST_USE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = RUST_USE_PATTERN.exec(rawContent);
  while (match !== null) {
    const targetNodeId = context.layerNameToFirstNodeId.get((match[1] ?? "").toLowerCase());
    if (targetNodeId !== undefined) {
      addUniqueEdge(context.edges, context.seenEdges, fromNodeId, targetNodeId);
    }
    match = RUST_USE_PATTERN.exec(rawContent);
  }
};

const extractPolyglotFileEdges = (
  filePath: string,
  rawContent: string,
  fromNodeId: string,
  context: PolyglotEdgeScanContext,
): void => {
  if (JS_FILE_EXTENSION_PATTERN.test(filePath)) {
    extractJsImportEdges(filePath, rawContent, fromNodeId, context);
    return;
  }
  if (filePath.endsWith(".rs")) {
    extractRustUseEdges(rawContent, fromNodeId, context);
    return;
  }
  if (filePath.endsWith(".py")) {
    extractDottedImportEdges(rawContent, PYTHON_IMPORT_PATTERN, fromNodeId, context);
    return;
  }
  if (filePath.endsWith(".java")) {
    extractDottedImportEdges(rawContent, JAVA_IMPORT_PATTERN, fromNodeId, context);
  }
};

const collectSingleLayerNodes = async (
  srcRoot: string,
  layerDirName: string,
  rootTech: ArchitectureTechSlug | undefined,
  acc: LayeredWorkspaceAccumulator,
): Promise<void> => {
  const layerKind = directoryTechService.classifyDirectoryKind(layerDirName);
  const layerLabel = directoryTechService.toDisplayLabel(layerDirName);
  const layerPath = path.join(srcRoot, layerDirName);
  acc.layers.push({ id: layerDirName, label: layerLabel, kind: layerKind });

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
    const nodeId = `${layerDirName}-${baseId}`;
    if (!acc.layerNameToFirstNodeId.has(layerDirName.toLowerCase())) {
      acc.layerNameToFirstNodeId.set(layerDirName.toLowerCase(), nodeId);
    }

    const rawItemLabel = directoryTechService.toDisplayLabel(item.name);
    const nodeLabel =
      item.isDirectory() && ROLE_SUBFOLDER_NAMES.has(item.name.toLowerCase())
        ? `${layerLabel} ${rawItemLabel}`
        : rawItemLabel;
    const childSubDirs = item.isDirectory()
      ? (await directoryTechService.listEntriesSafely(itemPath))
          .filter((child) => child.isDirectory() && !IGNORED_SCAN_DIRS.has(child.name))
          .map((child) => child.name)
      : [];
    const subtitle = childSubDirs.length > 0 ? childSubDirs.join(" • ") : undefined;

    acc.nodes.push({
      id: nodeId,
      label: nodeLabel,
      layerId: layerDirName,
      kind: layerKind,
      tech: rootTech,
      subtitle,
    });

    const itemFiles = item.isDirectory()
      ? await directoryTechService.collectSourceFiles(itemPath, 2)
      : [itemPath];
    acc.nodeFilesMap.set(nodeId, itemFiles);
    for (const filePath of itemFiles) {
      acc.fileToNodeId.set(path.resolve(filePath), nodeId);
    }
  }
};

const scanAllLayeredFileEdges = async (
  nodeFilesMap: ReadonlyMap<string, readonly string[]>,
  scanContext: PolyglotEdgeScanContext,
): Promise<void> => {
  for (const [fromNodeId, files] of nodeFilesMap.entries()) {
    for (const filePath of files) {
      const rawContent = await directoryTechService.readTextIfExists(filePath);
      if (rawContent !== null) {
        extractPolyglotFileEdges(filePath, rawContent, fromNodeId, scanContext);
      }
    }
  }
};

const LAYER_TIER_PRIORITY: Readonly<Record<ArchitectureNodeKind, number>> = {
  frontend: 0,
  gateway: 1,
  api: 2,
  module: 3,
  adapter: 4,
  domain: 5,
  queue: 6,
  cache: 7,
  database: 8,
  external: 9,
  infra: 10,
};

const buildCrossLayerGraph = (
  layers: readonly ArchitectureLayerSpec[],
  nodes: readonly ArchitectureNodeSpec[],
  edges: readonly ArchitectureEdgeSpec[],
): {
  readonly inDegree: Map<string, number>;
  readonly outgoing: Map<string, Set<string>>;
} => {
  const layerIds = new Set(layers.map((layer) => layer.id));
  const nodeLayerById = new Map(nodes.map((node) => [node.id, node.layerId ?? ""]));
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, Set<string>>();
  for (const layer of layers) {
    inDegree.set(layer.id, 0);
    outgoing.set(layer.id, new Set<string>());
  }
  for (const edge of edges) {
    const fromLayer = nodeLayerById.get(edge.from) ?? "";
    const toLayer = nodeLayerById.get(edge.to) ?? "";
    const isValidCrossLayer =
      fromLayer !== toLayer && layerIds.has(fromLayer) && layerIds.has(toLayer);
    if (!isValidCrossLayer) {
      continue;
    }
    const targets = outgoing.get(fromLayer);
    if (targets !== undefined && !targets.has(toLayer)) {
      targets.add(toLayer);
      inDegree.set(toLayer, (inDegree.get(toLayer) ?? 0) + 1);
    }
  }
  return { inDegree, outgoing };
};

const orderScannedLayersTopologically = (
  layers: readonly ArchitectureLayerSpec[],
  nodes: readonly ArchitectureNodeSpec[],
  edges: readonly ArchitectureEdgeSpec[],
): readonly ArchitectureLayerSpec[] => {
  if (layers.length <= 1) {
    return layers;
  }
  const layerById = new Map(layers.map((layer) => [layer.id, layer]));
  const { inDegree, outgoing } = buildCrossLayerGraph(layers, nodes, edges);

  const compareLayers = (leftId: string, rightId: string): number => {
    const leftLayer = layerById.get(leftId);
    const rightLayer = layerById.get(rightId);
    const leftTier = LAYER_TIER_PRIORITY[leftLayer?.kind ?? "module"];
    const rightTier = LAYER_TIER_PRIORITY[rightLayer?.kind ?? "module"];
    if (leftTier !== rightTier) {
      return leftTier - rightTier;
    }
    const leftLabel = leftLayer?.label ?? leftId;
    const rightLabel = rightLayer?.label ?? rightId;
    if (leftLabel < rightLabel) {
      return -1;
    }
    return leftLabel > rightLabel ? 1 : 0;
  };

  const ready = layers
    .map((layer) => layer.id)
    .filter((id) => (inDegree.get(id) ?? 0) === 0)
    .sort(compareLayers);
  const orderedIds: string[] = [];
  const emitted = new Set<string>();

  while (ready.length > 0) {
    const nextId = ready.shift();
    if (nextId === undefined || emitted.has(nextId)) {
      continue;
    }
    emitted.add(nextId);
    orderedIds.push(nextId);
    for (const targetId of outgoing.get(nextId) ?? []) {
      const remaining = (inDegree.get(targetId) ?? 1) - 1;
      inDegree.set(targetId, remaining);
      if (remaining === 0 && !emitted.has(targetId)) {
        ready.push(targetId);
        ready.sort(compareLayers);
      }
    }
  }

  for (const id of layers
    .map((layer) => layer.id)
    .filter((id) => !emitted.has(id))
    .sort(compareLayers)) {
    orderedIds.push(id);
  }

  return orderedIds
    .map((id) => layerById.get(id))
    .filter((layer): layer is ArchitectureLayerSpec => layer !== undefined);
};

const PASSIVE_MODEL_NODE_PATTERN = /-(?:model|models)$/i;

const indexLayerEdges = (
  nodes: readonly ArchitectureNodeSpec[],
  edges: readonly ArchitectureEdgeSpec[],
): {
  readonly layerByNodeId: ReadonlyMap<string, string>;
  readonly intraAdj: ReadonlyMap<string, ReadonlySet<string>>;
  readonly activeCrossTargets: ReadonlyMap<string, ReadonlySet<string>>;
} => {
  const layerByNodeId = new Map(nodes.map((node) => [node.id, node.layerId ?? ""]));
  const intraAdj = new Map<string, Set<string>>();
  const activeCrossTargets = new Map<string, Set<string>>();
  for (const edge of edges) {
    const fromLayer = layerByNodeId.get(edge.from) ?? "";
    const toLayer = layerByNodeId.get(edge.to) ?? "";
    if (fromLayer.length > 0 && fromLayer === toLayer) {
      const neighbors = intraAdj.get(edge.from) ?? new Set<string>();
      neighbors.add(edge.to);
      intraAdj.set(edge.from, neighbors);
    } else if (
      fromLayer.length > 0 &&
      toLayer.length > 0 &&
      !PASSIVE_MODEL_NODE_PATTERN.test(edge.to)
    ) {
      const key = `${edge.from}->${toLayer}`;
      const targets = activeCrossTargets.get(key) ?? new Set<string>();
      targets.add(edge.to);
      activeCrossTargets.set(key, targets);
    }
  }
  return { layerByNodeId, intraAdj, activeCrossTargets };
};

const hasIntraTwoHopPath = (
  fromId: string,
  toId: string,
  intraAdj: ReadonlyMap<string, ReadonlySet<string>>,
): boolean => {
  const directNeighbors = intraAdj.get(fromId);
  if (directNeighbors === undefined) {
    return false;
  }
  for (const mid of directNeighbors) {
    if (mid !== toId && intraAdj.get(mid)?.has(toId) === true) {
      return true;
    }
  }
  return false;
};

const pruneRedundantRoleFolderEdges = (
  nodes: readonly ArchitectureNodeSpec[],
  edges: readonly ArchitectureEdgeSpec[],
): readonly ArchitectureEdgeSpec[] => {
  const { layerByNodeId, intraAdj, activeCrossTargets } = indexLayerEdges(nodes, edges);
  return edges.filter((edge) => {
    const fromLayer = layerByNodeId.get(edge.from) ?? "";
    const toLayer = layerByNodeId.get(edge.to) ?? "";
    if (fromLayer.length > 0 && fromLayer === toLayer) {
      return !hasIntraTwoHopPath(edge.from, edge.to, intraAdj);
    }
    const isRedundantPassiveModel =
      fromLayer !== "domain" &&
      PASSIVE_MODEL_NODE_PATTERN.test(edge.to) &&
      (activeCrossTargets.get(`${edge.from}->${toLayer}`)?.size ?? 0) > 0;
    return !isRedundantPassiveModel;
  });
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

  const acc: LayeredWorkspaceAccumulator = {
    layers: [],
    nodes: [],
    fileToNodeId: new Map<string, string>(),
    nodeFilesMap: new Map<string, readonly string[]>(),
    layerNameToFirstNodeId: new Map<string, string>(),
  };

  for (const layerDir of layerDirs) {
    await collectSingleLayerNodes(srcRoot, layerDir.name, rootTech, acc);
  }

  if (acc.nodes.length === 0) {
    return null;
  }

  const edges: ArchitectureEdgeSpec[] = [];
  const scanContext: PolyglotEdgeScanContext = {
    fileToNodeId: acc.fileToNodeId,
    layerNameToFirstNodeId: acc.layerNameToFirstNodeId,
    edges,
    seenEdges: new Set<string>(),
  };
  await scanAllLayeredFileEdges(acc.nodeFilesMap, scanContext);
  const cleanEdges = pruneRedundantRoleFolderEdges(acc.nodes, edges);

  return {
    title: `${projectName} Architecture`,
    layers: orderScannedLayersTopologically(acc.layers, acc.nodes, cleanEdges),
    nodes: acc.nodes,
    edges: cleanEdges,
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
