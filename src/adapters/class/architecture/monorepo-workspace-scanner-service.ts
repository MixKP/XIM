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

interface MonorepoContainerDef {
  readonly dirName: string;
  readonly label: string;
  readonly kind: ArchitectureNodeKind;
}

const MONOREPO_CONTAINER_DEFS: readonly MonorepoContainerDef[] = [
  { dirName: "apps", label: "Applications", kind: "frontend" },
  { dirName: "services", label: "Backend Services", kind: "api" },
  { dirName: "packages", label: "Shared Packages", kind: "domain" },
  { dirName: "libs", label: "Shared Libraries", kind: "domain" },
];

interface MonorepoScanAccumulator {
  readonly layers: ArchitectureLayerSpec[];
  readonly nodes: ArchitectureNodeSpec[];
  readonly packageNameToNodeId: Map<string, string>;
  readonly nodeDepsMap: Map<string, readonly string[]>;
}

const collectMonorepoContainerNodes = async (
  workspaceRoot: string,
  container: MonorepoContainerDef,
  acc: MonorepoScanAccumulator,
): Promise<void> => {
  const containerPath = path.join(workspaceRoot, container.dirName);
  if (!(await filesystemPathService.pathExists(containerPath))) {
    return;
  }
  const memberEntries = (await directoryTechService.listEntriesSafely(containerPath)).filter(
    (entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name),
  );
  if (memberEntries.length === 0) {
    return;
  }

  acc.layers.push({ id: container.dirName, label: container.label, kind: container.kind });

  for (const member of memberEntries.slice(0, MAX_NODES_PER_LAYER)) {
    const memberDir = path.join(containerPath, member.name);
    const nodeId = `${container.dirName}-${member.name}`;
    const inferredKind =
      container.dirName === "apps"
        ? directoryTechService.classifyDirectoryKind(member.name)
        : container.kind;
    const memberTech = await directoryTechService.detectDirectoryTech(memberDir);
    const hasMemberDockerfile = await filesystemPathService.pathExists(
      path.join(memberDir, "Dockerfile"),
    );

    acc.nodes.push({
      id: nodeId,
      label: `${container.dirName}/${member.name}`,
      layerId: container.dirName,
      kind: inferredKind,
      tech: memberTech,
      subtitle: hasMemberDockerfile ? "Docker" : undefined,
    });

    const pkgInfo = await directoryTechService.readPackageDeps(memberDir);
    if (pkgInfo === null) {
      continue;
    }
    if (pkgInfo.packageName !== null) {
      acc.packageNameToNodeId.set(pkgInfo.packageName, nodeId);
    }
    acc.nodeDepsMap.set(nodeId, pkgInfo.dependencies);
  }
};

const buildMonorepoPackageEdges = (
  nodeDepsMap: ReadonlyMap<string, readonly string[]>,
  packageNameToNodeId: ReadonlyMap<string, string>,
): ArchitectureEdgeSpec[] => {
  const edges: ArchitectureEdgeSpec[] = [];
  const seenEdges = new Set<string>();
  for (const [fromId, depNames] of nodeDepsMap.entries()) {
    for (const depName of depNames) {
      const toId = packageNameToNodeId.get(depName);
      if (toId === undefined || toId === fromId) {
        continue;
      }
      const edgeKey = `${fromId}->${toId}`;
      if (!seenEdges.has(edgeKey)) {
        seenEdges.add(edgeKey);
        edges.push({ from: fromId, to: toId, label: "depends on" });
      }
    }
  }
  return edges;
};

const scanMonorepoWorkspace = async (
  workspaceRoot: string,
  projectName: string,
): Promise<ArchitectureDiagramSpec | null> => {
  const acc: MonorepoScanAccumulator = {
    layers: [],
    nodes: [],
    packageNameToNodeId: new Map<string, string>(),
    nodeDepsMap: new Map<string, readonly string[]>(),
  };

  for (const container of MONOREPO_CONTAINER_DEFS) {
    await collectMonorepoContainerNodes(workspaceRoot, container, acc);
  }

  if (acc.nodes.length === 0) {
    return null;
  }

  return {
    title: `${projectName} Workspace Architecture`,
    layers: acc.layers,
    nodes: acc.nodes,
    edges: buildMonorepoPackageEdges(acc.nodeDepsMap, acc.packageNameToNodeId),
  };
};

class MonorepoWorkspaceScannerService {
  public scanMonorepoWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    return scanMonorepoWorkspace(workspaceRoot, projectName);
  }
}

export const monorepoWorkspaceScannerService = new MonorepoWorkspaceScannerService();
