import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ArchitectureTechSlug } from "../../domain/model/architecture-tech.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
} from "../../domain/model/architecture-diagram.js";
import type { ArchitectureRepository } from "../../domain/repository/architecture-repository.js";
import { filesystemPathService } from "../class/foundation/filesystem-path-service.js";
import { directoryTechService } from "../class/architecture/directory-tech-service.js";
import { dockerComposeScannerService } from "../class/architecture/docker-compose-scanner-service.js";
import { goWorkspaceScannerService } from "../class/architecture/go-workspace-scanner-service.js";
import { layeredSourceScannerService } from "../class/architecture/layered-source-scanner-service.js";
import { monorepoWorkspaceScannerService } from "../class/architecture/monorepo-workspace-scanner-service.js";
import { umlSourceScannerService } from "../class/architecture/uml-source-scanner-service.js";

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

  public async saveMarkdownDoc(filePath: string, markdown: string): Promise<void> {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, markdown, "utf8");
  }

  public async readDiagramXml(filePath: string): Promise<string | null> {
    if (!(await filesystemPathService.pathExists(filePath))) {
      return null;
    }
    return readFile(filePath, "utf8");
  }

  public async scanWorkspaceArchitecture(workspaceRoot: string): Promise<ArchitectureDiagramSpec> {
    const resolvedRoot = path.resolve(workspaceRoot);
    const projectName = path.basename(resolvedRoot) || "Project";
    const rootTech = await directoryTechService.detectDirectoryTech(resolvedRoot);

    const baseSpec =
      (await monorepoWorkspaceScannerService.scanMonorepoWorkspace(resolvedRoot, projectName)) ??
      (await goWorkspaceScannerService.scanGoWorkspace(resolvedRoot, projectName)) ??
      (await layeredSourceScannerService.scanLayeredSrcWorkspace(
        resolvedRoot,
        projectName,
        rootTech,
      )) ??
      buildStarterCleanArchitecture(projectName, rootTech);

    const withInfra = await dockerComposeScannerService.appendDockerInfraLayer(
      resolvedRoot,
      projectName,
      baseSpec,
    );
    const umlPages = await umlSourceScannerService.scanWorkspaceUmlPages(resolvedRoot, projectName);
    if (umlPages.length === 0) {
      return withInfra;
    }
    return {
      title: withInfra.title,
      layers: withInfra.layers,
      nodes: withInfra.nodes,
      edges: withInfra.edges,
      umlPages,
    };
  }
}
