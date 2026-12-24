import type {
  ArchitectureBoundaryWarning,
  ArchitectureDiagramSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../model/architecture-diagram.js";
import { umlEdgeOverlapAuditService } from "./uml-edge-overlap-audit-service.js";
import { umlMermaidService } from "./uml-mermaid-service.js";

const OUTER_LAYER_KINDS: ReadonlySet<ArchitectureNodeKind> = new Set([
  "adapter",
  "database",
  "cache",
  "queue",
  "frontend",
  "gateway",
  "api",
  "infra",
]);

const CLIENT_OR_EXTERNAL_KINDS: ReadonlySet<ArchitectureNodeKind> = new Set([
  "frontend",
  "external",
]);

const DATA_STORE_KINDS: ReadonlySet<ArchitectureNodeKind> = new Set(["database", "cache"]);

const HIGH_FAN_OUT_THRESHOLD = 6;
const PASSIVE_INTRA_LAYER_ROLE_ID_PATTERN = /-(?:model|models|interface|interfaces)$/i;

type VisitState = "unvisited" | "visiting" | "done";

const resolveEffectiveNodeKind = (
  node: ArchitectureNodeSpec,
  layerMap: ReadonlyMap<string, ArchitectureLayerSpec>,
): ArchitectureNodeKind => {
  const layer = node.layerId !== undefined ? layerMap.get(node.layerId) : undefined;
  return layer?.kind ?? node.kind ?? "module";
};

const canonicalizeCycleIds = (cycleIds: readonly string[]): readonly string[] => {
  if (cycleIds.length <= 1) {
    return cycleIds;
  }
  let minIndex = 0;
  for (let index = 1; index < cycleIds.length; index += 1) {
    const candidate = cycleIds[index];
    const currentMin = cycleIds[minIndex];
    if (candidate !== undefined && currentMin !== undefined && candidate < currentMin) {
      minIndex = index;
    }
  }
  return [...cycleIds.slice(minIndex), ...cycleIds.slice(0, minIndex)];
};

const buildCycleWarningIfNew = (
  cycleIds: readonly string[],
  fallbackLastId: string,
  nodeMap: ReadonlyMap<string, ArchitectureNodeSpec>,
  seenCycleKeys: Set<string>,
): ArchitectureBoundaryWarning | null => {
  const rotated = canonicalizeCycleIds(cycleIds);
  const cycleKey = rotated.join("->");
  if (seenCycleKeys.has(cycleKey)) {
    return null;
  }
  seenCycleKeys.add(cycleKey);
  const labels = rotated.map((id) => nodeMap.get(id)?.label ?? id);
  const firstLabel = labels[0] ?? fallbackLastId;
  const lastLabel = labels[labels.length - 1] ?? fallbackLastId;
  const cycleChain = [...labels, firstLabel].join(" -> ");
  return {
    fromLabel: firstLabel,
    toLabel: lastLabel,
    message: `Circular dependency (ADP violation): Cycle detected across ${cycleChain}. Break the cycle via Dependency Inversion or event decoupling.`,
  };
};

class ArchitectureAuditService {
  public auditArchitectureBoundaries(
    spec: ArchitectureDiagramSpec,
  ): readonly ArchitectureBoundaryWarning[] {
    const layerMap = new Map(spec.layers.map((layer) => [layer.id, layer]));
    const nodeMap = new Map(spec.nodes.map((node) => [node.id, node]));
    const adjacency = new Map<string, Set<string>>();
    const seenDirectedEdges = new Set<string>();
    const warnings: ArchitectureBoundaryWarning[] = [];

    for (const edge of spec.edges) {
      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      if (fromNode === undefined || toNode === undefined) {
        continue;
      }

      if (fromNode.id !== toNode.id) {
        let targets = adjacency.get(fromNode.id);
        if (targets === undefined) {
          targets = new Set<string>();
          adjacency.set(fromNode.id, targets);
        }
        targets.add(toNode.id);
      }

      const directedKey = `${fromNode.id}->${toNode.id}`;
      if (seenDirectedEdges.has(directedKey)) {
        continue;
      }
      seenDirectedEdges.add(directedKey);

      const fromKind = resolveEffectiveNodeKind(fromNode, layerMap);
      const toKind = resolveEffectiveNodeKind(toNode, layerMap);

      if (fromKind === "domain" && OUTER_LAYER_KINDS.has(toKind)) {
        warnings.push({
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          message: `Clean Architecture inversion: Domain component '${fromNode.label}' depends outward on '${toNode.label}' (${toKind}). Invert via a Domain port interface.`,
        });
      }

      if (CLIENT_OR_EXTERNAL_KINDS.has(fromKind) && DATA_STORE_KINDS.has(toKind)) {
        warnings.push({
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          message: `DFD trust-boundary violation: '${fromNode.label}' (${fromKind}) accesses data store '${toNode.label}' (${toKind}) directly without a mediating service/API process.`,
        });
      }

      if (
        DATA_STORE_KINDS.has(fromKind) &&
        DATA_STORE_KINDS.has(toKind) &&
        fromNode.id !== toNode.id
      ) {
        warnings.push({
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          message: `DFD data-store violation: Data store '${fromNode.label}' (${fromKind}) flows directly into data store '${toNode.label}' (${toKind}) without a mediating process or worker.`,
        });
      }
    }

    warnings.push(...this.detectCircularDependencies(spec.nodes, nodeMap, adjacency));
    warnings.push(...this.detectHighFanOutNodes(spec.nodes, nodeMap, adjacency));

    return warnings;
  }

  private detectCircularDependencies(
    nodes: readonly ArchitectureNodeSpec[],
    nodeMap: ReadonlyMap<string, ArchitectureNodeSpec>,
    adjacency: ReadonlyMap<string, ReadonlySet<string>>,
  ): readonly ArchitectureBoundaryWarning[] {
    const state = new Map<string, VisitState>();
    const path: string[] = [];
    const seenCycleKeys = new Set<string>();
    const warnings: ArchitectureBoundaryWarning[] = [];

    const visit = (nodeId: string): void => {
      state.set(nodeId, "visiting");
      path.push(nodeId);

      const neighbors = adjacency.get(nodeId);
      if (neighbors !== undefined) {
        for (const neighborId of neighbors) {
          const neighborState = state.get(neighborId) ?? "unvisited";
          if (neighborState === "visiting") {
            const cycleStartIndex = path.indexOf(neighborId);
            const warning =
              cycleStartIndex !== -1
                ? buildCycleWarningIfNew(
                    path.slice(cycleStartIndex),
                    nodeId,
                    nodeMap,
                    seenCycleKeys,
                  )
                : null;
            if (warning !== null) {
              warnings.push(warning);
            }
          } else if (neighborState === "unvisited") {
            visit(neighborId);
          }
        }
      }

      path.pop();
      state.set(nodeId, "done");
    };

    for (const node of nodes) {
      if ((state.get(node.id) ?? "unvisited") === "unvisited") {
        visit(node.id);
      }
    }

    return warnings;
  }

  private detectHighFanOutNodes(
    nodes: readonly ArchitectureNodeSpec[],
    nodeMap: ReadonlyMap<string, ArchitectureNodeSpec>,
    adjacency: ReadonlyMap<string, ReadonlySet<string>>,
  ): readonly ArchitectureBoundaryWarning[] {
    const warnings: ArchitectureBoundaryWarning[] = [];
    for (const node of nodes) {
      const targets = adjacency.get(node.id);
      if (targets === undefined) {
        continue;
      }
      const externalTargetCount = [...targets].filter((targetId) => {
        const targetNode = nodeMap.get(targetId);
        const isPassiveIntraLayerContract =
          node.layerId !== undefined &&
          targetNode?.layerId === node.layerId &&
          PASSIVE_INTRA_LAYER_ROLE_ID_PATTERN.test(targetId);
        return !isPassiveIntraLayerContract;
      }).length;
      if (externalTargetCount >= HIGH_FAN_OUT_THRESHOLD) {
        warnings.push({
          fromLabel: node.label,
          toLabel: `${externalTargetCount} components`,
          message: `High Fan-Out coupling: '${node.label}' depends directly on ${externalTargetCount} components (Fan-Out >= ${HIGH_FAN_OUT_THRESHOLD}). Decompose via a Facade, Mediator, or focused sub-modules.`,
        });
      }
    }
    return warnings;
  }

  public renderArchitectureMermaid(spec: ArchitectureDiagramSpec): string {
    const lines: string[] = ["```mermaid", "flowchart TD"];
    const mermaidIdMap = new Map<string, string>();

    for (let index = 0; index < spec.nodes.length; index += 1) {
      const node = spec.nodes[index];
      if (node !== undefined) {
        mermaidIdMap.set(node.id, `N${index + 1}`);
      }
    }

    const assignedNodeIds = new Set<string>();
    for (let layerIndex = 0; layerIndex < spec.layers.length; layerIndex += 1) {
      const layer = spec.layers[layerIndex];
      if (layer === undefined) {
        continue;
      }
      const layerNodes = spec.nodes.filter((node) => node.layerId === layer.id);
      if (layerNodes.length === 0) {
        continue;
      }
      lines.push(`  subgraph L${layerIndex + 1}["${layer.label.replace(/"/g, "'")}"]`);
      for (const node of layerNodes) {
        assignedNodeIds.add(node.id);
        const mId = mermaidIdMap.get(node.id) ?? node.id;
        lines.push(`    ${mId}["${node.label.replace(/"/g, "'")}"]`);
      }
      lines.push("  end");
    }

    for (const node of spec.nodes) {
      if (!assignedNodeIds.has(node.id)) {
        const mId = mermaidIdMap.get(node.id) ?? node.id;
        lines.push(`  ${mId}["${node.label.replace(/"/g, "'")}"]`);
      }
    }

    for (const edge of spec.edges) {
      const fromId = mermaidIdMap.get(edge.from);
      const toId = mermaidIdMap.get(edge.to);
      if (fromId === undefined || toId === undefined) {
        continue;
      }
      if (edge.label !== undefined && edge.label.trim().length > 0) {
        lines.push(`  ${fromId} -->|"${edge.label.replace(/"/g, "'")}"| ${toId}`);
      } else {
        lines.push(`  ${fromId} --> ${toId}`);
      }
    }

    lines.push("```");
    return lines.join("\n");
  }

  public formatArchitectureSummary(
    spec: ArchitectureDiagramSpec,
    diagramFilePath?: string,
    rawXml?: string,
  ): string {
    const umlOverlapWarnings: readonly ArchitectureBoundaryWarning[] =
      rawXml !== undefined
        ? umlEdgeOverlapAuditService
            .auditDrawioXmlUmlEdges(diagramFilePath ?? "architecture.drawio", rawXml)
            .map((finding) => ({
              severity: "warning" as const,
              fromLabel: "UML Diagram",
              toLabel: "Connector",
              message: finding.message,
            }))
        : [];
    const warnings = [...this.auditArchitectureBoundaries(spec), ...umlOverlapWarnings];
    const nodeMap = new Map(spec.nodes.map((node) => [node.id, node]));
    const lines: string[] = [`# Architecture: ${spec.title}`];

    if (diagramFilePath !== undefined) {
      lines.push(`File: \`${diagramFilePath}\``);
    }
    lines.push(
      `Summary: ${spec.layers.length} layer(s), ${spec.nodes.length} component(s), ${spec.edges.length} connection(s)`,
      "",
    );

    const groupedNodeIds = new Set<string>();
    for (const layer of spec.layers) {
      const layerNodes = spec.nodes.filter((node) => node.layerId === layer.id);
      lines.push(`## Layer: ${layer.label}`);
      if (layerNodes.length === 0) {
        lines.push("- (empty)");
      } else {
        for (const node of layerNodes) {
          groupedNodeIds.add(node.id);
          lines.push(this.formatNodeBullet(node));
        }
      }
      lines.push("");
    }

    const ungrouped = spec.nodes.filter((node) => !groupedNodeIds.has(node.id));
    if (ungrouped.length > 0) {
      lines.push("## Components");
      for (const node of ungrouped) {
        lines.push(this.formatNodeBullet(node));
      }
      lines.push("");
    }

    if (spec.edges.length > 0) {
      lines.push("## Connections");
      for (const edge of spec.edges) {
        const fromLabel = nodeMap.get(edge.from)?.label ?? edge.from;
        const toLabel = nodeMap.get(edge.to)?.label ?? edge.to;
        const edgeLabel =
          edge.label !== undefined && edge.label.trim().length > 0 ? ` (${edge.label.trim()})` : "";
        lines.push(`- ${fromLabel} -> ${toLabel}${edgeLabel}`);
      }
      lines.push("");
    }

    if (warnings.length > 0) {
      lines.push("## Boundary Warnings");
      for (const warning of warnings) {
        lines.push(`- [warning] ${warning.message}`);
      }
      lines.push("");
    }

    if (spec.nodes.length > 0 || spec.umlPages === undefined || spec.umlPages.length === 0) {
      lines.push("## Mermaid Preview", "", this.renderArchitectureMermaid(spec));
    }

    if (spec.umlPages !== undefined && spec.umlPages.length > 0) {
      lines.push(umlMermaidService.formatUmlPagesSummary(spec.umlPages));
    }

    return lines.join("\n");
  }

  private formatNodeBullet(node: ArchitectureNodeSpec): string {
    const techTag = node.tech !== undefined && node.tech.length > 0 ? ` \`[${node.tech}]\`` : "";
    const subTag =
      node.subtitle !== undefined && node.subtitle.trim().length > 0
        ? ` — ${node.subtitle.trim()}`
        : "";
    return `- **${node.label}**${techTag}${subTag}`;
  }
}

export const architectureAuditService = new ArchitectureAuditService();
