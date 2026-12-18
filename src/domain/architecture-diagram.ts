export const ARCHITECTURE_NODE_KINDS = [
  "frontend",
  "api",
  "domain",
  "adapter",
  "database",
  "external",
  "module",
] as const;

export type ArchitectureNodeKind = (typeof ARCHITECTURE_NODE_KINDS)[number];

export interface ArchitectureLayerSpec {
  readonly id: string;
  readonly label: string;
  readonly kind?: ArchitectureNodeKind;
}

export interface ArchitectureNodeSpec {
  readonly id: string;
  readonly label: string;
  readonly layerId?: string;
  readonly kind?: ArchitectureNodeKind;
  readonly subtitle?: string;
}

export interface ArchitectureEdgeSpec {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
}

export interface ArchitectureDiagramSpec {
  readonly title: string;
  readonly layers: readonly ArchitectureLayerSpec[];
  readonly nodes: readonly ArchitectureNodeSpec[];
  readonly edges: readonly ArchitectureEdgeSpec[];
}

export interface ArchitectureBoundaryWarning {
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly message: string;
}

export interface ArchitectureRepository {
  saveDiagramXml(filePath: string, xml: string): Promise<void>;
  readDiagramXml(filePath: string): Promise<string | null>;
  scanWorkspaceArchitecture(workspaceRoot: string): Promise<ArchitectureDiagramSpec>;
}

export interface LaunchArchitectureStudioRequest {
  readonly diagramFilePath: string;
  readonly workspaceRoot: string;
  readonly port?: number;
  readonly shouldOpenBrowser: boolean;
  readonly shouldWaitUntilClosed: boolean;
}

export interface ArchitectureStudioSessionOutcome {
  readonly studioUrl: string;
  readonly diagramFilePath: string;
  readonly didAutoImportFromWorkspace: boolean;
  readonly waitUntilClosed: () => Promise<void>;
  readonly closeServer: () => Promise<void>;
}

export interface ArchitectureStudioLauncher {
  launchStudio(request: LaunchArchitectureStudioRequest): Promise<ArchitectureStudioSessionOutcome>;
}

export const DEFAULT_ARCHITECTURE_FILE = "docs/architecture.drawio" as const;

interface PaletteStyle {
  readonly fill: string;
  readonly stroke: string;
  readonly laneFill: string;
}

const KIND_PALETTE: Readonly<Record<ArchitectureNodeKind, PaletteStyle>> = {
  frontend: { fill: "#dae8fc", stroke: "#6c8ebf", laneFill: "#f2f7ff" },
  api: { fill: "#fff2cc", stroke: "#d6b656", laneFill: "#fffdf5" },
  domain: { fill: "#d5e8d4", stroke: "#82b366", laneFill: "#f4fbf3" },
  adapter: { fill: "#e1d5e7", stroke: "#9673a6", laneFill: "#faf5fc" },
  database: { fill: "#ffe6cc", stroke: "#d79b00", laneFill: "#fff8f0" },
  external: { fill: "#f5f5f5", stroke: "#666666", laneFill: "#fafafa" },
  module: { fill: "#f5f5f5", stroke: "#666666", laneFill: "#fafafa" },
};

const COLUMNS_PER_LANE = 4;
const NODE_WIDTH = 200;
const NODE_HEIGHT = 64;
const NODE_GAP_X = 28;
const NODE_GAP_Y = 24;
const LANE_PADDING_X = 24;
const LANE_HEADER_HEIGHT = 36;
const LANE_PADDING_BOTTOM = 24;
const LANE_GAP_Y = 28;
const CANVAS_ORIGIN_X = 40;
const CANVAS_ORIGIN_Y = 40;

function escapeXml(rawValue: string): string {
  return rawValue
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function unescapeXmlAndHtml(rawValue: string): string {
  const xmlUnescaped = rawValue
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

  const withoutLineBreaks = xmlUnescaped
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:div|p|li|tr)>/gi, " ");

  return withoutLineBreaks
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toSafeCellId(prefix: string, rawId: string): string {
  const cleaned = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");
  return `${prefix}-${cleaned.length > 0 ? cleaned : "item"}`;
}

function resolvePalette(kind?: ArchitectureNodeKind): PaletteStyle {
  return KIND_PALETTE[kind ?? "module"];
}

export function renderDrawioXml(spec: ArchitectureDiagramSpec): string {
  const normalizedTitle = spec.title.trim();
  if (normalizedTitle.length === 0) {
    throw new Error("Architecture diagram title is required.");
  }
  if (spec.nodes.length === 0) {
    throw new Error("Architecture diagram requires at least one node.");
  }

  const nodeIdSet = new Set<string>();
  for (const node of spec.nodes) {
    const trimmedId = node.id.trim();
    if (trimmedId.length === 0) {
      throw new Error("Every architecture node requires a non-empty 'id'.");
    }
    if (nodeIdSet.has(trimmedId)) {
      throw new Error(`Duplicate architecture node id '${trimmedId}'.`);
    }
    nodeIdSet.add(trimmedId);
  }

  for (const edge of spec.edges) {
    if (!nodeIdSet.has(edge.from)) {
      throw new Error(`Edge source '${edge.from}' does not match any node id.`);
    }
    if (!nodeIdSet.has(edge.to)) {
      throw new Error(`Edge target '${edge.to}' does not match any node id.`);
    }
  }

  const declaredLayerIds = new Set(spec.layers.map((layer) => layer.id));
  const unassignedNodes = spec.nodes.filter(
    (node) => node.layerId === undefined || !declaredLayerIds.has(node.layerId),
  );

  const effectiveLayers: ArchitectureLayerSpec[] = [...spec.layers];
  if (unassignedNodes.length > 0) {
    effectiveLayers.push({
      id: "unassigned-components",
      label: "Components",
      kind: "module",
    });
  }

  const laneWidth =
    LANE_PADDING_X * 2 + COLUMNS_PER_LANE * NODE_WIDTH + (COLUMNS_PER_LANE - 1) * NODE_GAP_X;

  const cellXmlLines: string[] = [
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />',
  ];

  const nodeToCellId = new Map<string, string>();
  let currentLaneY = CANVAS_ORIGIN_Y;

  for (const layer of effectiveLayers) {
    const laneNodes =
      layer.id === "unassigned-components"
        ? unassignedNodes
        : spec.nodes.filter((node) => node.layerId === layer.id);

    const rowCount = Math.max(1, Math.ceil(laneNodes.length / COLUMNS_PER_LANE));
    const laneHeight =
      LANE_HEADER_HEIGHT +
      NODE_GAP_Y +
      rowCount * NODE_HEIGHT +
      (rowCount - 1) * NODE_GAP_Y +
      LANE_PADDING_BOTTOM;

    const laneCellId = toSafeCellId("layer", layer.id);
    const lanePalette = resolvePalette(layer.kind);
    const laneStyle = `swimlane;horizontal=1;startSize=${LANE_HEADER_HEIGHT};rounded=1;whiteSpace=wrap;html=1;fillColor=${lanePalette.laneFill};strokeColor=${lanePalette.stroke};fontStyle=1;`;

    cellXmlLines.push(
      `        <mxCell id="${escapeXml(laneCellId)}" value="${escapeXml(layer.label)}" style="${laneStyle}" vertex="1" parent="1">`,
      `          <mxGeometry x="${CANVAS_ORIGIN_X}" y="${currentLaneY}" width="${laneWidth}" height="${laneHeight}" as="geometry" />`,
      "        </mxCell>",
    );

    for (let index = 0; index < laneNodes.length; index += 1) {
      const node = laneNodes[index];
      if (node === undefined) {
        continue;
      }
      const col = index % COLUMNS_PER_LANE;
      const row = Math.floor(index / COLUMNS_PER_LANE);
      const nodeX = LANE_PADDING_X + col * (NODE_WIDTH + NODE_GAP_X);
      const nodeY = LANE_HEADER_HEIGHT + NODE_GAP_Y + row * (NODE_HEIGHT + NODE_GAP_Y);
      const nodeCellId = toSafeCellId("node", node.id);
      nodeToCellId.set(node.id, nodeCellId);

      const nodePalette = resolvePalette(node.kind ?? layer.kind);
      const nodeStyle = `rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=${nodePalette.fill};strokeColor=${nodePalette.stroke};`;
      const displayLabel =
        node.subtitle !== undefined && node.subtitle.trim().length > 0
          ? `${node.label}\n(${node.subtitle.trim()})`
          : node.label;

      cellXmlLines.push(
        `        <mxCell id="${escapeXml(nodeCellId)}" value="${escapeXml(displayLabel)}" style="${nodeStyle}" vertex="1" parent="${escapeXml(laneCellId)}">`,
        `          <mxGeometry x="${nodeX}" y="${nodeY}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" as="geometry" />`,
        "        </mxCell>",
      );
    }

    currentLaneY += laneHeight + LANE_GAP_Y;
  }

  for (let index = 0; index < spec.edges.length; index += 1) {
    const edge = spec.edges[index];
    if (edge === undefined) {
      continue;
    }
    const sourceCellId = nodeToCellId.get(edge.from);
    const targetCellId = nodeToCellId.get(edge.to);
    if (sourceCellId === undefined || targetCellId === undefined) {
      continue;
    }
    const edgeCellId = `edge-${index + 1}`;
    const edgeLabel = edge.label !== undefined ? escapeXml(edge.label.trim()) : "";
    const edgeStyle =
      "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=1;";

    cellXmlLines.push(
      `        <mxCell id="${edgeCellId}" value="${edgeLabel}" style="${edgeStyle}" edge="1" parent="1" source="${escapeXml(sourceCellId)}" target="${escapeXml(targetCellId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }

  const pageHeight = Math.max(600, currentLaneY + 60);
  const pageWidth = laneWidth + CANVAS_ORIGIN_X * 2;

  return [
    '<mxfile host="xim" modified="2026-01-01T00:00:00.000Z" agent="xim" version="24.0.0">',
    `  <diagram id="xim-architecture" name="${escapeXml(normalizedTitle)}">`,
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${pageWidth}" pageHeight="${pageHeight}" math="0" shadow="0">`,
    "      <root>",
    ...cellXmlLines,
    "      </root>",
    "    </mxGraphModel>",
    "  </diagram>",
    "</mxfile>",
    "",
  ].join("\n");
}

interface RawMxCell {
  readonly id: string;
  readonly value: string;
  readonly style: string;
  readonly parent: string;
  readonly source: string;
  readonly target: string;
  readonly isVertex: boolean;
  readonly isEdge: boolean;
  readonly isConnectable: boolean;
}

function readXmlAttribute(tagBody: string, attributeName: string): string {
  const pattern = new RegExp(`\\b${attributeName}="([^"]*)"`);
  const match = pattern.exec(tagBody);
  return match?.[1] ?? "";
}

function inferNodeKindFromText(label: string): ArchitectureNodeKind {
  const lower = label.toLowerCase();
  if (/\b(?:domain|core|entity|entities|model)\b/.test(lower)) {
    return "domain";
  }
  if (/\b(?:frontend|web|ui|client|react|vue|angular|svelte|next)\b/.test(lower)) {
    return "frontend";
  }
  if (/\b(?:database|db|postgres|mysql|mongo|redis|cache|storage|sql)\b/.test(lower)) {
    return "database";
  }
  if (/\b(?:adapter|infra|infrastructure|gateway|repository|repo)\b/.test(lower)) {
    return "adapter";
  }
  if (/\b(?:api|cli|mcp|controller|http|server|gateway|route)\b/.test(lower)) {
    return "api";
  }
  if (/\b(?:external|third-party|vendor|stripe|auth0)\b/.test(lower)) {
    return "external";
  }
  return "module";
}

function parseRawMxCells(rawXml: string): readonly RawMxCell[] {
  const cells: RawMxCell[] = [];
  const cellTagPattern = /<mxCell\b([^>]*?)(?:\/>|>)/g;

  let match: RegExpExecArray | null = cellTagPattern.exec(rawXml);
  while (match !== null) {
    const attrs = match[1] ?? "";
    const id = readXmlAttribute(attrs, "id");
    if (id.length > 0 && id !== "0" && id !== "1") {
      cells.push({
        id,
        value: unescapeXmlAndHtml(readXmlAttribute(attrs, "value")),
        style: readXmlAttribute(attrs, "style"),
        parent: readXmlAttribute(attrs, "parent"),
        source: readXmlAttribute(attrs, "source"),
        target: readXmlAttribute(attrs, "target"),
        isVertex: readXmlAttribute(attrs, "vertex") === "1",
        isEdge: readXmlAttribute(attrs, "edge") === "1",
        isConnectable: readXmlAttribute(attrs, "connectable") !== "0",
      });
    }
    match = cellTagPattern.exec(rawXml);
  }

  return cells;
}

export function parseDrawioXml(rawXml: string): ArchitectureDiagramSpec {
  if (!rawXml.includes("<mxfile") && !rawXml.includes("<mxGraphModel")) {
    throw new Error("Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'.");
  }

  const diagramTagMatch = /<diagram\b([^>]*)>/.exec(rawXml);
  const titleAttr =
    diagramTagMatch !== null ? readXmlAttribute(diagramTagMatch[1] ?? "", "name") : "";
  const title = titleAttr.length > 0 ? unescapeXmlAndHtml(titleAttr) : "Architecture";

  const rawCells = parseRawMxCells(rawXml);
  const edgeIds = new Set(rawCells.filter((cell) => cell.isEdge).map((cell) => cell.id));

  const edgeChildLabels = new Map<string, string>();
  const edgeLabelCellIds = new Set<string>();
  for (const cell of rawCells) {
    const isEdgeLabelCell =
      edgeIds.has(cell.parent) &&
      (!cell.isConnectable || cell.style.toLowerCase().includes("edgelabel"));
    if (isEdgeLabelCell) {
      edgeLabelCellIds.add(cell.id);
      if (cell.value.length > 0) {
        edgeChildLabels.set(cell.parent, cell.value);
      }
    }
  }

  const vertexCells = rawCells.filter((cell) => cell.isVertex && !edgeLabelCellIds.has(cell.id));
  const parentCounts = new Map<string, number>();
  for (const cell of vertexCells) {
    if (cell.parent.length > 0 && cell.parent !== "0" && cell.parent !== "1") {
      parentCounts.set(cell.parent, (parentCounts.get(cell.parent) ?? 0) + 1);
    }
  }

  const layerIds = new Set<string>();
  const layers: ArchitectureLayerSpec[] = [];
  for (const cell of vertexCells) {
    const styleLower = cell.style.toLowerCase();
    const isSwimlane =
      styleLower.includes("swimlane") ||
      styleLower.includes("container=1") ||
      (parentCounts.get(cell.id) ?? 0) > 0;
    if (isSwimlane) {
      layerIds.add(cell.id);
      const label = cell.value.length > 0 ? cell.value : cell.id;
      layers.push({
        id: cell.id,
        label,
        kind: inferNodeKindFromText(label),
      });
    }
  }

  const nodes: ArchitectureNodeSpec[] = [];
  const validNodeIds = new Set<string>();
  for (const cell of vertexCells) {
    if (layerIds.has(cell.id)) {
      continue;
    }
    const label = cell.value.length > 0 ? cell.value : cell.id;
    const layerId = layerIds.has(cell.parent) ? cell.parent : undefined;
    nodes.push({
      id: cell.id,
      label,
      layerId,
      kind: inferNodeKindFromText(label),
    });
    validNodeIds.add(cell.id);
  }

  const edges: ArchitectureEdgeSpec[] = [];
  for (const cell of rawCells) {
    if (!cell.isEdge) {
      continue;
    }
    if (!validNodeIds.has(cell.source) || !validNodeIds.has(cell.target)) {
      continue;
    }
    const labelText = cell.value.length > 0 ? cell.value : (edgeChildLabels.get(cell.id) ?? "");
    edges.push({
      from: cell.source,
      to: cell.target,
      label: labelText.length > 0 ? labelText : undefined,
    });
  }

  return { title, layers, nodes, edges };
}

export function auditArchitectureBoundaries(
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

    const isDomainToOuter =
      fromKind === "domain" &&
      (toKind === "adapter" || toKind === "database" || toKind === "frontend" || toKind === "api");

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

export function renderArchitectureMermaid(spec: ArchitectureDiagramSpec): string {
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

export function formatArchitectureSummary(
  spec: ArchitectureDiagramSpec,
  diagramFilePath?: string,
): string {
  const warnings = auditArchitectureBoundaries(spec);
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
        lines.push(`- **${node.label}**`);
      }
    }
    lines.push("");
  }

  const ungrouped = spec.nodes.filter((node) => !groupedNodeIds.has(node.id));
  if (ungrouped.length > 0) {
    lines.push("## Components");
    for (const node of ungrouped) {
      lines.push(`- **${node.label}**`);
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

  lines.push("## Mermaid Preview", "", renderArchitectureMermaid(spec));

  return lines.join("\n");
}
