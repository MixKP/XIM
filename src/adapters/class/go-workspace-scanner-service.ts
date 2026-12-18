import path from "node:path";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../domain/model/architecture-diagram.js";
import { filesystemPathService } from "./filesystem-path-service.js";
import { IGNORED_SCAN_DIRS, MAX_NODES_PER_LAYER } from "../model/directory-scan.js";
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

  const layers: ArchitectureLayerSpec[] = [];
  const nodes: ArchitectureNodeSpec[] = [];
  const importPathToNodeId = new Map<string, string>();
  const nodeFilesMap = new Map<string, readonly string[]>();

  for (const rootDef of GO_WORKSPACE_ROOTS) {
    const rootDirPath = path.join(workspaceRoot, rootDef.dirName);
    if (!(await filesystemPathService.pathExists(rootDirPath))) {
      continue;
    }
    const subDirs = (await directoryTechService.listEntriesSafely(rootDirPath))
      .filter((entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name))
      .slice(0, MAX_NODES_PER_LAYER);

    if (subDirs.length === 0) {
      continue;
    }

    layers.push({ id: rootDef.dirName, label: rootDef.label, kind: rootDef.kind });

    for (const subDir of subDirs) {
      const subDirPath = path.join(rootDirPath, subDir.name);
      const nodeId = `${rootDef.dirName}-${subDir.name}`;
      const inferredKind =
        rootDef.dirName === "cmd" ? "api" : directoryTechService.classifyDirectoryKind(subDir.name);

      nodes.push({
        id: nodeId,
        label: `${rootDef.dirName}/${subDir.name}`,
        layerId: rootDef.dirName,
        kind: inferredKind,
        tech: "go",
      });

      const goFiles = (await directoryTechService.collectSourceFiles(subDirPath, 2)).filter(
        (file) => file.endsWith(".go"),
      );
      nodeFilesMap.set(nodeId, goFiles);

      const relativePkgPath = `${rootDef.dirName}/${subDir.name}`;
      importPathToNodeId.set(relativePkgPath, nodeId);
      if (modulePath.length > 0) {
        importPathToNodeId.set(`${modulePath}/${relativePkgPath}`, nodeId);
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
      const content = await directoryTechService.readTextIfExists(filePath);
      if (content !== null) {
        scanGoFileImports(content, fromNodeId, importPathToNodeId, edges, seenEdges);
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

class GoWorkspaceScannerService {
  public scanGoWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    return scanGoWorkspace(workspaceRoot, projectName);
  }
}

export const goWorkspaceScannerService = new GoWorkspaceScannerService();
