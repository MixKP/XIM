import path from "node:path";
import { architectureTechService } from "../../../domain/class/architecture/architecture-tech-service.js";
import { MAX_NODES_PER_LAYER } from "../../model/directory-scan.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeSpec,
} from "../../../domain/model/architecture-diagram.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";
import { directoryTechService } from "./directory-tech-service.js";

interface ComposeServiceEntry {
  readonly name: string;
  readonly image?: string;
  readonly hasBuild: boolean;
}

interface MutableComposeServiceDraft {
  name: string;
  image?: string;
  hasBuild: boolean;
}

const COMPOSE_FILE_NAMES = [
  "docker-compose.yml",
  "docker-compose.yaml",
  "compose.yml",
  "compose.yaml",
] as const;

const COMPOSE_IMAGE_LINE_PATTERN = /^image:\s*["']?([^"'\s#]+)["']?/i;
const INFRA_LAYER_ID = "infra-containers";
const ROOT_CONTAINER_NODE_ID = "infra-docker-app";

const INFRA_LAYER_SPEC: ArchitectureLayerSpec = {
  id: INFRA_LAYER_ID,
  label: "Infrastructure & Containers",
  kind: "infra",
};

const pushCompletedDraft = (
  services: ComposeServiceEntry[],
  draft: MutableComposeServiceDraft | null,
): void => {
  if (draft !== null) {
    services.push({
      name: draft.name,
      image: draft.image,
      hasBuild: draft.hasBuild,
    });
  }
};

interface ComposeParseState {
  readonly services: ComposeServiceEntry[];
  isInsideServices: boolean;
  currentDraft: MutableComposeServiceDraft | null;
}

const applyComposePropertyLine = (draft: MutableComposeServiceDraft, trimmed: string): void => {
  const imageMatch = COMPOSE_IMAGE_LINE_PATTERN.exec(trimmed);
  if (imageMatch !== null && imageMatch[1] !== undefined) {
    draft.image = imageMatch[1];
  } else if (trimmed.startsWith("build:")) {
    draft.hasBuild = true;
  }
};

const processComposeLine = (state: ComposeParseState, rawLine: string): void => {
  const trimmed = rawLine.trim();
  if (trimmed.length === 0 || trimmed.startsWith("#")) {
    return;
  }
  const indent = rawLine.length - rawLine.trimStart().length;

  if (indent === 0) {
    if (state.isInsideServices) {
      pushCompletedDraft(state.services, state.currentDraft);
      state.currentDraft = null;
    }
    state.isInsideServices = trimmed === "services:" || trimmed.startsWith("services:");
    return;
  }

  if (!state.isInsideServices) {
    return;
  }

  if (indent === 2 && trimmed.endsWith(":")) {
    pushCompletedDraft(state.services, state.currentDraft);
    state.currentDraft = { name: trimmed.slice(0, -1).trim(), hasBuild: false };
    return;
  }

  if (state.currentDraft !== null && indent >= 4) {
    applyComposePropertyLine(state.currentDraft, trimmed);
  }
};

const parseDockerComposeServices = (rawYaml: string): readonly ComposeServiceEntry[] => {
  const state: ComposeParseState = {
    services: [],
    isInsideServices: false,
    currentDraft: null,
  };

  for (const rawLine of rawYaml.split(/\r?\n/)) {
    processComposeLine(state, rawLine);
  }

  pushCompletedDraft(state.services, state.currentDraft);
  return state.services;
};

const appendDockerInfraLayer = async (
  workspaceRoot: string,
  projectName: string,
  baseSpec: ArchitectureDiagramSpec,
): Promise<ArchitectureDiagramSpec> => {
  const infraNodes: ArchitectureNodeSpec[] = [];
  const existingNodeIds = new Set(baseSpec.nodes.map((node) => node.id));

  const hasRootDockerfile = await filesystemPathService.pathExists(
    path.join(workspaceRoot, "Dockerfile"),
  );
  if (hasRootDockerfile && !existingNodeIds.has(ROOT_CONTAINER_NODE_ID)) {
    existingNodeIds.add(ROOT_CONTAINER_NODE_ID);
    infraNodes.push({
      id: ROOT_CONTAINER_NODE_ID,
      label: `${directoryTechService.toDisplayLabel(projectName)} Container`,
      layerId: INFRA_LAYER_ID,
      kind: "infra",
      tech: "docker",
      subtitle: "Dockerfile",
    });
  }

  for (const composeFileName of COMPOSE_FILE_NAMES) {
    const composeContent = await directoryTechService.readTextIfExists(
      path.join(workspaceRoot, composeFileName),
    );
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
        architectureTechService.inferTechSlugFromText(`${service.image ?? ""} ${service.name}`) ??
        "docker";
      const visual = architectureTechService.getArchitectureTechVisual(inferredTech);
      const displayLabel =
        inferredTech !== "docker"
          ? visual.displayName
          : directoryTechService.toDisplayLabel(service.name);

      infraNodes.push({
        id: candidateId,
        label: displayLabel,
        layerId: INFRA_LAYER_ID,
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

  const hasInfraLayer = baseSpec.layers.some((layer) => layer.id === INFRA_LAYER_ID);
  const layers: ArchitectureLayerSpec[] = hasInfraLayer
    ? [...baseSpec.layers]
    : [...baseSpec.layers, INFRA_LAYER_SPEC];

  return {
    title: baseSpec.title,
    layers,
    nodes: [...baseSpec.nodes, ...infraNodes],
    edges: [...baseSpec.edges],
  };
};

class DockerComposeScannerService {
  public parseDockerComposeServices(rawYaml: string): readonly ComposeServiceEntry[] {
    return parseDockerComposeServices(rawYaml);
  }

  public appendDockerInfraLayer(
    workspaceRoot: string,
    projectName: string,
    baseSpec: ArchitectureDiagramSpec,
  ): Promise<ArchitectureDiagramSpec> {
    return appendDockerInfraLayer(workspaceRoot, projectName, baseSpec);
  }
}

export const dockerComposeScannerService = new DockerComposeScannerService();
