import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ArchitectureTechSlug } from "../../domain/architecture/architecture-tech.model.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
} from "../../domain/architecture/architecture-diagram.model.js";
import type { ArchitectureRepository } from "../../domain/architecture/architecture.repository.js";
import { pathExists } from "../system/filesystem-path.service.js";
import { detectDirectoryTech } from "./directory-tech.service.js";
import { appendDockerInfraLayer } from "./docker-compose-scanner.service.js";
import { scanGoWorkspace } from "./go-workspace-scanner.service.js";
import { scanLayeredSrcWorkspace } from "./layered-source-scanner.service.js";
import { scanMonorepoWorkspace } from "./monorepo-workspace-scanner.service.js";

const STARTER_CLEAN_LAYERS: readonly ArchitectureLayerSpec[] = [
  { id: "presentation", label: "Presentation / Entrypoints", kind: "frontend" },
  { id: "application", label: "Application / Use Cases", kind: "api" },
  { id: "domain", label: "Domain Core", kind: "domain" },
  { id: "infrastructure", label: "Infrastructure Adapters", kind: "adapter" },
];

const STARTER_CLEAN_EDGES: readonly ArchitectureEdgeSpec[] = [
  { from: "web-ui", to: "use-cases", label: "invokes" },
  { from: "use-cases", to: "domain-model", label: "uses ports" },
  { from: "persistence", to: "domain-model", label: "implements ports" },
];

const buildStarterCleanArchitecture = (
  projectName: string,
  primaryTech?: ArchitectureTechSlug,
): ArchitectureDiagramSpec => {
  return {
    title: `${projectName} Architecture`,
    layers: STARTER_CLEAN_LAYERS,
    nodes: [
      {
        id: "web-ui",
        label: "Web / CLI Interface",
        layerId: "presentation",
        kind: "frontend",
      },
      {
        id: "use-cases",
        label: "Application Services",
        layerId: "application",
        kind: "api",
        tech: primaryTech,
      },
      {
        id: "domain-model",
        label: "Domain Entities & Ports",
        layerId: "domain",
        kind: "domain",
        tech: primaryTech,
      },
      {
        id: "persistence",
        label: "Database / External Adapters",
        layerId: "infrastructure",
        kind: "adapter",
      },
    ],
    edges: STARTER_CLEAN_EDGES,
  };
};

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
    const rootTech = await detectDirectoryTech(resolvedRoot);

    const baseSpec =
      (await scanMonorepoWorkspace(resolvedRoot, projectName)) ??
      (await scanGoWorkspace(resolvedRoot, projectName)) ??
      (await scanLayeredSrcWorkspace(resolvedRoot, projectName, rootTech)) ??
      buildStarterCleanArchitecture(projectName, rootTech);

    return appendDockerInfraLayer(resolvedRoot, projectName, baseSpec);
  }
}
