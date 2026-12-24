import path from "node:path";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../../domain/model/architecture-diagram.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";
import { IGNORED_SCAN_DIRS, MAX_NODES_PER_LAYER } from "../../model/directory-scan.js";
import { directoryTechService } from "./directory-tech-service.js";

interface GoWorkspaceRootDef {
  readonly dirName: string;
  readonly label: string;
  readonly kind: ArchitectureNodeKind;
}

const GO_MODULE_DIRECTIVE_PATTERN = /^module\s+(\S+)/m;
const GO_IMPORT_STRING_PATTERN = /"([^"]+)"/g;

const GO_WORKSPACE_ROOTS: readonly GoWorkspaceRootDef[] = [
  { dirName: "cmd", label: "Entrypoints (cmd)", kind: "api" },
  { dirName: "internal", label: "Internal Packages", kind: "domain" },
  { dirName: "pkg", label: "Shared Packages (pkg)", kind: "module" },
];

const recordMatchedGoImport = (
  importedPath: string,
  fromNodeId: string,
  importPathToNodeId: ReadonlyMap<string, string>,
  edges: ArchitectureEdgeSpec[],
  seenEdges: Set<string>,
): void => {
  for (const [pkgImport, targetNodeId] of importPathToNodeId.entries()) {
    const isMatchedTarget =
      targetNodeId !== fromNodeId &&
      (importedPath === pkgImport || importedPath.startsWith(`${pkgImport}/`));
    if (!isMatchedTarget) {
      continue;
    }
    const edgeKey = `${fromNodeId}->${targetNodeId}`;
    if (!seenEdges.has(edgeKey)) {
      seenEdges.add(edgeKey);
      edges.push({ from: fromNodeId, to: targetNodeId });
    }
  }
};

const scanGoFileImports = (
  content: string,
  fromNodeId: string,
  importPathToNodeId: ReadonlyMap<string, string>,
  edges: ArchitectureEdgeSpec[],
  seenEdges: Set<string>,
): void => {
  GO_IMPORT_STRING_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = GO_IMPORT_STRING_PATTERN.exec(content);
  while (match !== null) {
    recordMatchedGoImport(match[1] ?? "", fromNodeId, importPathToNodeId, edges, seenEdges);
    match = GO_IMPORT_STRING_PATTERN.exec(content);
  }
};

interface GoWorkspaceScanAccumulator {
  readonly layers: ArchitectureLayerSpec[];
  readonly nodes: ArchitectureNodeSpec[];
  readonly importPathToNodeId: Map<string, string>;
  readonly nodeFilesMap: Map<string, readonly string[]>;
}

const collectGoRootLayer = async (
  workspaceRoot: string,
  modulePath: string,
  rootDef: GoWorkspaceRootDef,
  acc: GoWorkspaceScanAccumulator,
): Promise<void> => {
  const rootDirPath = path.join(workspaceRoot, rootDef.dirName);
  if (!(await filesystemPathService.pathExists(rootDirPath))) {
    return;
  }
  const subDirs = (await directoryTechService.listEntriesSafely(rootDirPath))
    .filter((entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name))
    .slice(0, MAX_NODES_PER_LAYER);

  if (subDirs.length === 0) {
    return;
  }

  acc.layers.push({ id: rootDef.dirName, label: rootDef.label, kind: rootDef.kind });

  for (const subDir of subDirs) {
    const subDirPath = path.join(rootDirPath, subDir.name);
    const nodeId = `${rootDef.dirName}-${subDir.name}`;
    const inferredKind =
      rootDef.dirName === "cmd" ? "api" : directoryTechService.classifyDirectoryKind(subDir.name);

    acc.nodes.push({
      id: nodeId,
      label: `${rootDef.dirName}/${subDir.name}`,
      layerId: rootDef.dirName,
      kind: inferredKind,
      tech: "go",
    });

    const goFiles = (await directoryTechService.collectSourceFiles(subDirPath, 2)).filter((file) =>
      file.endsWith(".go"),
    );
    acc.nodeFilesMap.set(nodeId, goFiles);

    const relativePkgPath = `${rootDef.dirName}/${subDir.name}`;
    acc.importPathToNodeId.set(relativePkgPath, nodeId);
    if (modulePath.length > 0) {
      acc.importPathToNodeId.set(`${modulePath}/${relativePkgPath}`, nodeId);
    }
  }
};

const collectAllGoImportEdges = async (
  nodeFilesMap: ReadonlyMap<string, readonly string[]>,
  importPathToNodeId: ReadonlyMap<string, string>,
): Promise<ArchitectureEdgeSpec[]> => {
  const edges: ArchitectureEdgeSpec[] = [];
  const seenEdges = new Set<string>();
  for (const [fromNodeId, files] of nodeFilesMap.entries()) {
    for (const filePath of files) {
      const content = await directoryTechService.readTextIfExists(filePath);
      if (content !== null) {
        scanGoFileImports(content, fromNodeId, importPathToNodeId, edges, seenEdges);
      }
    }
  }
  return edges;
};

const scanGoWorkspace = async (
  workspaceRoot: string,
  projectName: string,
): Promise<ArchitectureDiagramSpec | null> => {
  const goModContent = await directoryTechService.readTextIfExists(
    path.join(workspaceRoot, "go.mod"),
  );
  if (goModContent === null) {
    return null;
  }

  const moduleMatch = GO_MODULE_DIRECTIVE_PATTERN.exec(goModContent);
  const modulePath = moduleMatch?.[1]?.trim() ?? "";

  const acc: GoWorkspaceScanAccumulator = {
    layers: [],
    nodes: [],
    importPathToNodeId: new Map<string, string>(),
    nodeFilesMap: new Map<string, readonly string[]>(),
  };

  for (const rootDef of GO_WORKSPACE_ROOTS) {
    await collectGoRootLayer(workspaceRoot, modulePath, rootDef, acc);
  }

  if (acc.nodes.length === 0) {
    return null;
  }

  const edges = await collectAllGoImportEdges(acc.nodeFilesMap, acc.importPathToNodeId);

  return {
    title: `${projectName} Architecture`,
    layers: acc.layers,
    nodes: acc.nodes,
    edges,
  };
};

class GoWorkspaceScannerService {
  public scanGoWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    return scanGoWorkspace(workspaceRoot, projectName);
  }
}

export const goWorkspaceScannerService = new GoWorkspaceScannerService();
