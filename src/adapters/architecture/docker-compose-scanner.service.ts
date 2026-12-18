import path from "node:path";
import {
  getArchitectureTechVisual,
  inferTechSlugFromText,
} from "../../domain/architecture/architecture-tech.service.js";
import type {
  ArchitectureDiagramSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeSpec,
} from "../../domain/architecture/architecture-diagram.model.js";
import { pathExists } from "../system/filesystem-path.service.js";
import { MAX_NODES_PER_LAYER, readTextIfExists, toDisplayLabel } from "./directory-tech.service.js";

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

export const parseDockerComposeServices = (rawYaml: string): readonly ComposeServiceEntry[] => {
  const lines = rawYaml.split(/\r?\n/);
  const services: ComposeServiceEntry[] = [];
  let isInsideServices = false;
  let currentDraft: MutableComposeServiceDraft | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }
    const indent = rawLine.length - rawLine.trimStart().length;

    if (indent === 0) {
      if (isInsideServices) {
        pushCompletedDraft(services, currentDraft);
        currentDraft = null;
      }
      isInsideServices = trimmed === "services:" || trimmed.startsWith("services:");
      continue;
    }

    if (!isInsideServices) {
      continue;
    }

    if (indent === 2 && trimmed.endsWith(":")) {
      pushCompletedDraft(services, currentDraft);
      currentDraft = { name: trimmed.slice(0, -1).trim(), hasBuild: false };
      continue;
    }

    if (currentDraft !== null && indent >= 4) {
      const imageMatch = COMPOSE_IMAGE_LINE_PATTERN.exec(trimmed);
      if (imageMatch !== null && imageMatch[1] !== undefined) {
        currentDraft.image = imageMatch[1];
      } else if (trimmed.startsWith("build:")) {
        currentDraft.hasBuild = true;
      }
    }
  }

  pushCompletedDraft(services, currentDraft);
  return services;
};

export const appendDockerInfraLayer = async (
  workspaceRoot: string,
  projectName: string,
  baseSpec: ArchitectureDiagramSpec,
): Promise<ArchitectureDiagramSpec> => {
  const infraNodes: ArchitectureNodeSpec[] = [];
  const existingNodeIds = new Set(baseSpec.nodes.map((node) => node.id));

  const hasRootDockerfile = await pathExists(path.join(workspaceRoot, "Dockerfile"));
  if (hasRootDockerfile && !existingNodeIds.has(ROOT_CONTAINER_NODE_ID)) {
    existingNodeIds.add(ROOT_CONTAINER_NODE_ID);
    infraNodes.push({
      id: ROOT_CONTAINER_NODE_ID,
      label: `${toDisplayLabel(projectName)} Container`,
      layerId: INFRA_LAYER_ID,
      kind: "infra",
      tech: "docker",
      subtitle: "Dockerfile",
    });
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
