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
import {
  getArchitectureTechVisual,
  inferTechSlugFromText,
  type ArchitectureTechSlug,
} from "../domain/architecture-tech-icons.js";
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
const JS_IMPORT_PATTERN = /(?:from\s+["']([^"']+)["']|import\s+["']([^"']+)["'])/g;
const RUST_USE_PATTERN = /\buse\s+crate::([a-zA-Z0-9_]+)/g;
const PYTHON_IMPORT_PATTERN = /\bfrom\s+\.?([a-zA-Z0-9_.]+)\s+import\b/g;
const JAVA_IMPORT_PATTERN = /\bimport\s+([a-zA-Z0-9_.]+);/g;
const GO_IMPORT_STRING_PATTERN = /"([^"]+)"/g;
const MAX_NODES_PER_LAYER = 8;

const COMPOSE_FILE_NAMES = [
  "docker-compose.yml",
  "docker-compose.yaml",
  "compose.yml",
  "compose.yaml",
] as const;

interface ComposeServiceEntry {
  readonly name: string;
  readonly image?: string;
  readonly hasBuild: boolean;
}

function classifyDirectoryKind(dirName: string): ArchitectureNodeKind {
  const lower = dirName.toLowerCase();
  if (lower === "domain" || lower === "core" || lower === "entities" || lower === "models") {
    return "domain";
  }
  if (lower === "adapters" || lower === "repositories" || lower === "repository") {
    return "adapter";
  }
  if (lower === "infra" || lower === "infrastructure" || lower === "deploy" || lower === "docker") {
    return "infra";
  }
  if (lower === "queue" || lower === "events" || lower === "workers" || lower === "messaging") {
    return "queue";
  }
  if (lower === "cache" || lower === "redis") {
    return "cache";
  }
  if (lower === "gateway" || lower === "edge" || lower === "ingress" || lower === "proxy") {
    return "gateway";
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
    lower === "cmd" ||
    lower === "controllers" ||
    lower === "controller" ||
    lower === "routes" ||
    lower === "server" ||
    lower === "handlers" ||
    lower === "service" ||
    lower === "services"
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

async function readTextIfExists(filePath: string): Promise<string | null> {
  if (!(await pathExists(filePath))) {
    return null;
  }
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
}

function parseDockerComposeServices(rawYaml: string): readonly ComposeServiceEntry[] {
  const lines = rawYaml.split(/\r?\n/);
  const services: ComposeServiceEntry[] = [];
  let isInsideServices = false;
  let currentServiceName: string | null = null;
  let currentImage: string | undefined;
  let hasCurrentBuild = false;

  const flushService = (): void => {
    if (currentServiceName !== null) {
      services.push({
        name: currentServiceName,
        image: currentImage,
        hasBuild: hasCurrentBuild,
      });
    }
    currentServiceName = null;
    currentImage = undefined;
    hasCurrentBuild = false;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    const indent = rawLine.length - rawLine.trimStart().length;

    if (indent === 0) {
      if (isInsideServices) {
        flushService();
      }
      isInsideServices = trimmed === "services:" || trimmed.startsWith("services:");
      continue;
    }

    if (!isInsideServices) {
      continue;
    }

    if (indent === 2 && trimmed.endsWith(":")) {
      flushService();
      currentServiceName = trimmed.slice(0, -1).trim();
      continue;
    }

    if (currentServiceName !== null && indent >= 4) {
      const imageMatch = /^image:\s*["']?([^"'\s#]+)["']?/i.exec(trimmed);
      if (imageMatch !== null && imageMatch[1] !== undefined) {
        currentImage = imageMatch[1];
      } else if (trimmed.startsWith("build:")) {
        hasCurrentBuild = true;
      }
    }
  }

  flushService();
  return services;
}

function buildStarterCleanArchitecture(
  projectName: string,
  primaryTech?: ArchitectureTechSlug,
): ArchitectureDiagramSpec {
  return {
    title: `${projectName} Architecture`,
    layers: [
      { id: "presentation", label: "Presentation / Entrypoints", kind: "frontend" },
      { id: "application", label: "Application / Use Cases", kind: "api" },
      { id: "domain", label: "Domain Core", kind: "domain" },
      { id: "infrastructure", label: "Infrastructure Adapters", kind: "adapter" },
    ],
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
    const rootTech = await this.detectDirectoryTech(resolvedRoot);

    let baseSpec: ArchitectureDiagramSpec | null = await this.tryScanMonorepoWorkspace(
      resolvedRoot,
      projectName,
    );

    if (baseSpec === null) {
      baseSpec = await this.tryScanGoWorkspace(resolvedRoot, projectName);
    }

    if (baseSpec === null) {
      baseSpec = await this.tryScanLayeredSrcWorkspace(resolvedRoot, projectName, rootTech);
    }

    const resolvedSpec = baseSpec ?? buildStarterCleanArchitecture(projectName, rootTech);
    return this.appendDockerInfraLayer(resolvedRoot, projectName, resolvedSpec);
  }

  private async detectDirectoryTech(dirPath: string): Promise<ArchitectureTechSlug | undefined> {
    if (await pathExists(path.join(dirPath, "go.mod"))) {
      return "go";
    }
    if (await pathExists(path.join(dirPath, "Cargo.toml"))) {
      return "rust";
    }

    const pomXml = await readTextIfExists(path.join(dirPath, "pom.xml"));
    const gradleFile =
      (await readTextIfExists(path.join(dirPath, "build.gradle"))) ??
      (await readTextIfExists(path.join(dirPath, "build.gradle.kts")));
    const javaManifest = pomXml ?? gradleFile;
    if (javaManifest !== null) {
      return /spring-boot/i.test(javaManifest) ? "spring-boot" : "java";
    }

    const pyProject = await readTextIfExists(path.join(dirPath, "pyproject.toml"));
    const requirements = await readTextIfExists(path.join(dirPath, "requirements.txt"));
    const pythonManifest = pyProject ?? requirements;
    if (pythonManifest !== null) {
      return /fastapi/i.test(pythonManifest) ? "fastapi" : "python";
    }

    const pkgInfo = await this.readPackageDeps(dirPath);
    if (pkgInfo !== null) {
      const depSet = new Set(pkgInfo.dependencies.map((dep) => dep.toLowerCase()));
      if (depSet.has("next")) {
        return "nextjs";
      }
      if (depSet.has("@nestjs/core")) {
        return "nestjs";
      }
      if (depSet.has("@angular/core")) {
        return "angular";
      }
      if (depSet.has("vue") || depSet.has("nuxt")) {
        return "vue";
      }
      if (depSet.has("react")) {
        return "react";
      }
      if (depSet.has("hono")) {
        return "hono";
      }
      if (depSet.has("typescript") || (await pathExists(path.join(dirPath, "tsconfig.json")))) {
        return "typescript";
      }
      return "nodejs";
    }

    return undefined;
  }

  private async tryScanGoWorkspace(
    workspaceRoot: string,
    projectName: string,
  ): Promise<ArchitectureDiagramSpec | null> {
    const goModContent = await readTextIfExists(path.join(workspaceRoot, "go.mod"));
    if (goModContent === null) {
      return null;
    }

    const moduleMatch = /^module\s+(\S+)/m.exec(goModContent);
    const modulePath = moduleMatch?.[1]?.trim() ?? "";

    const goRoots = [
      { dirName: "cmd", label: "Entrypoints (cmd)", kind: "api" as const },
      { dirName: "internal", label: "Internal Packages", kind: "domain" as const },
      { dirName: "pkg", label: "Shared Packages (pkg)", kind: "module" as const },
    ];

    const layers: ArchitectureLayerSpec[] = [];
    const nodes: ArchitectureNodeSpec[] = [];
    const importPathToNodeId = new Map<string, string>();
    const nodeFilesMap = new Map<string, readonly string[]>();

    for (const rootDef of goRoots) {
      const rootDirPath = path.join(workspaceRoot, rootDef.dirName);
      if (!(await pathExists(rootDirPath))) {
        continue;
      }
      const subDirs = (await listEntriesSafely(rootDirPath))
        .filter((entry) => entry.isDirectory() && !IGNORED_DIRS.has(entry.name))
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
        const memberTech = await this.detectDirectoryTech(memberDir);
        const hasMemberDockerfile = await pathExists(path.join(memberDir, "Dockerfile"));

        nodes.push({
          id: nodeId,
          label: `${container.dirName}/${member.name}`,
          layerId: container.dirName,
          kind: inferredKind,
          tech: memberTech,
          subtitle: hasMemberDockerfile ? "Docker" : undefined,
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

  private async resolveSourceRoot(workspaceRoot: string): Promise<string | null> {
    const javaMainRoot = path.join(workspaceRoot, "src", "main", "java");
    if (await pathExists(javaMainRoot)) {
      let current = javaMainRoot;
      for (let depth = 0; depth < 5; depth += 1) {
        const entries = (await listEntriesSafely(current)).filter(
          (entry) => entry.isDirectory() && !IGNORED_DIRS.has(entry.name),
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
    if (await pathExists(srcRoot)) {
      return srcRoot;
    }

    return null;
  }

  private async tryScanLayeredSrcWorkspace(
    workspaceRoot: string,
    projectName: string,
    rootTech?: ArchitectureTechSlug,
  ): Promise<ArchitectureDiagramSpec | null> {
    const srcRoot = await this.resolveSourceRoot(workspaceRoot);
    if (srcRoot === null) {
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
    const layerNameToFirstNodeId = new Map<string, string>();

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
        if (!layerNameToFirstNodeId.has(layerDir.name.toLowerCase())) {
          layerNameToFirstNodeId.set(layerDir.name.toLowerCase(), nodeId);
        }

        nodes.push({
          id: nodeId,
          label: toDisplayLabel(item.name),
          layerId: layerDir.name,
          kind: layerKind,
          tech: rootTech,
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

    const recordEdge = (fromId: string, toId: string): void => {
      if (fromId === toId) {
        return;
      }
      const edgeKey = `${fromId}->${toId}`;
      if (!seenEdges.has(edgeKey)) {
        seenEdges.add(edgeKey);
        edges.push({ from: fromId, to: toId });
      }
    };

    for (const [fromNodeId, files] of nodeFilesMap.entries()) {
      for (const filePath of files) {
        const rawContent = await readTextIfExists(filePath);
        if (rawContent === null) {
          continue;
        }

        if (/\.(?:ts|tsx|js|jsx|mjs)$/i.test(filePath)) {
          JS_IMPORT_PATTERN.lastIndex = 0;
          let match: RegExpExecArray | null = JS_IMPORT_PATTERN.exec(rawContent);
          while (match !== null) {
            const specifier = match[1] ?? match[2] ?? "";
            if (specifier.startsWith(".")) {
              const targetNodeId = this.resolveTargetNodeId(filePath, specifier, fileToNodeId);
              if (targetNodeId !== null) {
                recordEdge(fromNodeId, targetNodeId);
              }
            }
            match = JS_IMPORT_PATTERN.exec(rawContent);
          }
        } else if (filePath.endsWith(".rs")) {
          RUST_USE_PATTERN.lastIndex = 0;
          let match: RegExpExecArray | null = RUST_USE_PATTERN.exec(rawContent);
          while (match !== null) {
            const targetLayer = (match[1] ?? "").toLowerCase();
            const targetNodeId = layerNameToFirstNodeId.get(targetLayer);
            if (targetNodeId !== undefined) {
              recordEdge(fromNodeId, targetNodeId);
            }
            match = RUST_USE_PATTERN.exec(rawContent);
          }
        } else if (filePath.endsWith(".py")) {
          PYTHON_IMPORT_PATTERN.lastIndex = 0;
          let match: RegExpExecArray | null = PYTHON_IMPORT_PATTERN.exec(rawContent);
          while (match !== null) {
            const segments = (match[1] ?? "").toLowerCase().split(".");
            for (const segment of segments) {
              const targetNodeId = layerNameToFirstNodeId.get(segment);
              if (targetNodeId !== undefined) {
                recordEdge(fromNodeId, targetNodeId);
              }
            }
            match = PYTHON_IMPORT_PATTERN.exec(rawContent);
          }
        } else if (filePath.endsWith(".java")) {
          JAVA_IMPORT_PATTERN.lastIndex = 0;
          let match: RegExpExecArray | null = JAVA_IMPORT_PATTERN.exec(rawContent);
          while (match !== null) {
            const segments = (match[1] ?? "").toLowerCase().split(".");
            for (const segment of segments) {
              const targetNodeId = layerNameToFirstNodeId.get(segment);
              if (targetNodeId !== undefined) {
                recordEdge(fromNodeId, targetNodeId);
              }
            }
            match = JAVA_IMPORT_PATTERN.exec(rawContent);
          }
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

  private async appendDockerInfraLayer(
    workspaceRoot: string,
    projectName: string,
    baseSpec: ArchitectureDiagramSpec,
  ): Promise<ArchitectureDiagramSpec> {
    const infraNodes: ArchitectureNodeSpec[] = [];
    const existingNodeIds = new Set(baseSpec.nodes.map((node) => node.id));
    const infraLayerId = "infra-containers";

    const hasRootDockerfile = await pathExists(path.join(workspaceRoot, "Dockerfile"));
    if (hasRootDockerfile) {
      const containerNodeId = "infra-docker-app";
      if (!existingNodeIds.has(containerNodeId)) {
        existingNodeIds.add(containerNodeId);
        infraNodes.push({
          id: containerNodeId,
          label: `${toDisplayLabel(projectName)} Container`,
          layerId: infraLayerId,
          kind: "infra",
          tech: "docker",
          subtitle: "Dockerfile",
        });
      }
    }

    for (const composeFileName of COMPOSE_FILE_NAMES) {
      const composeContent = await readTextIfExists(path.join(workspaceRoot, composeFileName));
      if (composeContent === null) {
        continue;
      }
      const composeServices = parseDockerComposeServices(composeContent);
      for (const service of composeServices.slice(0, MAX_NODES_PER_LAYER)) {
        const candidateId = `infra-${service.name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}`;
        if (existingNodeIds.has(candidateId)) {
          continue;
        }
        existingNodeIds.add(candidateId);

        const inferredTech =
          inferTechSlugFromText(`${service.image ?? ""} ${service.name}`) ?? "docker";
        const visual = getArchitectureTechVisual(inferredTech);
        const displayLabel =
          inferredTech !== "docker" ? visual.displayName : toDisplayLabel(service.name);

        infraNodes.push({
          id: candidateId,
          label: displayLabel,
          layerId: infraLayerId,
          kind: "infra",
          tech: inferredTech,
          subtitle: service.image ?? (service.hasBuild ? "Docker Compose Build" : "Docker Service"),
        });
      }
      break;
    }

    if (infraNodes.length === 0) {
      return baseSpec;
    }

    const hasInfraLayer = baseSpec.layers.some((layer) => layer.id === infraLayerId);
    const layers: ArchitectureLayerSpec[] = hasInfraLayer
      ? [...baseSpec.layers]
      : [
          ...baseSpec.layers,
          { id: infraLayerId, label: "Infrastructure & Containers", kind: "infra" },
        ];

    return {
      title: baseSpec.title,
      layers,
      nodes: [...baseSpec.nodes, ...infraNodes],
      edges: [...baseSpec.edges],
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
