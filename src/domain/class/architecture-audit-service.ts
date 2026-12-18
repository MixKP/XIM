import type {
  ArchitectureBoundaryWarning,
  ArchitectureDiagramSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../model/architecture-diagram.js";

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

export class ArchitectureAuditService {
  public auditArchitectureBoundaries(
    spec: ArchitectureDiagramSpec,
  ): readonly ArchitectureBoundaryWarning[] {
    const layerMap = new Map(spec.layers.map((layer) => [layer.id, layer]));
    const nodeMap = new Map(spec.nodes.map((node) => [node.id, node]));
    const warnings: ArchitectureBoundaryWarning[] = [];

    for (const edge of spec.edges) {
      const fromNode = nodeMap.get(edge.from);
      const toNode = nodeMap.get(edge.to);
      if (fromNode === undefined || toNode === undefined) {
        continue;
      }

      const fromLayer = fromNode.layerId !== undefined ? layerMap.get(fromNode.layerId) : undefined;
      const toLayer = toNode.layerId !== undefined ? layerMap.get(toNode.layerId) : undefined;

      const fromKind = fromLayer?.kind ?? fromNode.kind ?? "module";
      const toKind = toLayer?.kind ?? toNode.kind ?? "module";

      const isDomainToOuter = fromKind === "domain" && OUTER_LAYER_KINDS.has(toKind);

      if (isDomainToOuter) {
        warnings.push({
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          message: `Clean Architecture inversion: Domain component '${fromNode.label}' depends outward on '${toNode.label}' (${toKind}). Invert via a Domain port interface.`,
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
  ): string {
    const warnings = this.auditArchitectureBoundaries(spec);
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

    lines.push("## Mermaid Preview", "", this.renderArchitectureMermaid(spec));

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

export const auditArchitectureBoundaries = (
  spec: ArchitectureDiagramSpec,
): readonly ArchitectureBoundaryWarning[] =>
  architectureAuditService.auditArchitectureBoundaries(spec);

export const renderArchitectureMermaid = (spec: ArchitectureDiagramSpec): string =>
  architectureAuditService.renderArchitectureMermaid(spec);

export const formatArchitectureSummary = (
  spec: ArchitectureDiagramSpec,
  diagramFilePath?: string,
): string => architectureAuditService.formatArchitectureSummary(spec, diagramFilePath);
