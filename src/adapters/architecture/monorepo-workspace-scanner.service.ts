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
  detectDirectoryTech,
  IGNORED_SCAN_DIRS,
  listEntriesSafely,
  MAX_NODES_PER_LAYER,
  readPackageDeps,
} from "./directory-tech.service.js";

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

export const scanMonorepoWorkspace = async (
  workspaceRoot: string,
  projectName: string,
): Promise<ArchitectureDiagramSpec | null> => {
  const layers: ArchitectureLayerSpec[] = [];
  const nodes: ArchitectureNodeSpec[] = [];
  const packageNameToNodeId = new Map<string, string>();
  const nodeDepsMap = new Map<string, readonly string[]>();

  for (const container of MONOREPO_CONTAINER_DEFS) {
    const containerPath = path.join(workspaceRoot, container.dirName);
    if (!(await pathExists(containerPath))) {
      continue;
    }
    const memberEntries = (await listEntriesSafely(containerPath)).filter(
      (entry) => entry.isDirectory() && !IGNORED_SCAN_DIRS.has(entry.name),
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
      const memberTech = await detectDirectoryTech(memberDir);
      const hasMemberDockerfile = await pathExists(path.join(memberDir, "Dockerfile"));

      nodes.push({
        id: nodeId,
        label: `${container.dirName}/${member.name}`,
        layerId: container.dirName,
        kind: inferredKind,
        tech: memberTech,
        subtitle: hasMemberDockerfile ? "Docker" : undefined,
      });

      const pkgInfo = await readPackageDeps(memberDir);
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
};
