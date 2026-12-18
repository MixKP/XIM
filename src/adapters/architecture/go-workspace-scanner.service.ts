import path from "node:path";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../domain/architecture/architecture-diagram.model.js";
import { pathExists } from "../system/filesystem-path.service.js";
import {
  classifyDirectoryKind,
  collectSourceFiles,
  IGNORED_SCAN_DIRS,
  listEntriesSafely,
  MAX_NODES_PER_LAYER,
  readTextIfExists,
} from "./directory-tech.service.js";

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

export const scanGoWorkspace = async (
  workspaceRoot: string,
  projectName: string,
): Promise<ArchitectureDiagramSpec | null> => {
  const goModContent = await readTextIfExists(path.join(workspaceRoot, "go.mod"));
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
    if (!(await pathExists(rootDirPath))) {
      continue;
    }
    const subDirs = (await listEntriesSafely(rootDirPath))
      .filter((entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name))
      .slice(0, MAX_NODES_PER_LAYER);

    if (subDirs.length === 0) {
      continue;
    }

    layers.push({ id: rootDef.dirName, label: rootDef.label, kind: rootDef.kind });

    for (const subDir of subDirs) {
      const subDirPath = path.join(rootDirPath, subDir.name);
      const nodeId = `${rootDef.dirName}-${subDir.name}`;
      const inferredKind = rootDef.dirName === "cmd" ? "api" : classifyDirectoryKind(subDir.name);

      nodes.push({
        id: nodeId,
        label: `${rootDef.dirName}/${subDir.name}`,
        layerId: rootDef.dirName,
        kind: inferredKind,
        tech: "go",
      });

      const goFiles = (await collectSourceFiles(subDirPath, 2)).filter((file) =>
        file.endsWith(".go"),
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
      const content = await readTextIfExists(filePath);
      if (content === null) {
        continue;
      }
      GO_IMPORT_STRING_PATTERN.lastIndex = 0;
      let match: RegExpExecArray | null = GO_IMPORT_STRING_PATTERN.exec(content);
      while (match !== null) {
        const importedPath = match[1] ?? "";
        for (const [pkgImport, targetNodeId] of importPathToNodeId.entries()) {
          if (
            targetNodeId !== fromNodeId &&
            (importedPath === pkgImport || importedPath.startsWith(`${pkgImport}/`))
          ) {
            const edgeKey = `${fromNodeId}->${targetNodeId}`;
            if (!seenEdges.has(edgeKey)) {
              seenEdges.add(edgeKey);
              edges.push({ from: fromNodeId, to: targetNodeId });
            }
          }
        }
        match = GO_IMPORT_STRING_PATTERN.exec(content);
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
