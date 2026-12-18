import {
  ARCHITECTURE_NODE_KINDS,
  getArchitectureTechVisual,
  getKindFallbackVisual,
  inferTechSlugFromText,
  listArchitectureTechVisuals,
  normalizeTechSlug,
  type ArchitectureNodeKind,
  type ArchitectureTechSlug,
} from "./architecture-tech-icons.js";

export { ARCHITECTURE_NODE_KINDS, type ArchitectureNodeKind };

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
  readonly tech?: string;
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

export interface DrawioCustomLibraryEntry {
  readonly title: string;
  readonly w: number;
  readonly h: number;
  readonly xml: string;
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
  readonly headerFill: string;
  readonly bodyFill: string;
  readonly stroke: string;
  readonly headerText: string;
}

const KIND_PALETTE: Readonly<Record<ArchitectureNodeKind, PaletteStyle>> = {
  frontend: {
    headerFill: "#DBEAFE",
    bodyFill: "#F8FBFF",
    stroke: "#3B82F6",
    headerText: "#1E3A8A",
  },
  gateway: {
    headerFill: "#E0E7FF",
    bodyFill: "#F8F9FF",
    stroke: "#6366F1",
    headerText: "#312E81",
  },
  api: {
    headerFill: "#FEF3C7",
    bodyFill: "#FFFDF7",
    stroke: "#D97706",
    headerText: "#78350F",
  },
  domain: {
    headerFill: "#D1FAE5",
    bodyFill: "#F4FBF8",
    stroke: "#10B981",
    headerText: "#064E3B",
  },
  queue: {
    headerFill: "#EDE9FE",
    bodyFill: "#FAF8FF",
    stroke: "#8B5CF6",
    headerText: "#4C1D95",
  },
  cache: {
    headerFill: "#FEE2E2",
    bodyFill: "#FFF8F8",
    stroke: "#EF4444",
    headerText: "#7F1D1D",
  },
  database: {
    headerFill: "#FFEDD5",
    bodyFill: "#FFFBF5",
    stroke: "#EA580C",
    headerText: "#7C2D12",
  },
  adapter: {
    headerFill: "#F3E8FF",
    bodyFill: "#FCF9FF",
    stroke: "#A855F7",
    headerText: "#581C87",
  },
  infra: {
    headerFill: "#E0F2FE",
    bodyFill: "#F5FAFF",
    stroke: "#0284C7",
    headerText: "#0C4A6E",
  },
  external: {
    headerFill: "#F1F5F9",
    bodyFill: "#F8FAFC",
    stroke: "#64748B",
    headerText: "#334155",
  },
  module: {
    headerFill: "#F1F5F9",
    bodyFill: "#F8FAFC",
    stroke: "#64748B",
    headerText: "#1E293B",
  },
};

const DEFAULT_LAYER_BY_KIND: Readonly<
  Record<ArchitectureNodeKind, { readonly id: string; readonly label: string }>
> = {
  frontend: { id: "frontend-layer", label: "Frontend & Clients" },
  gateway: { id: "gateway-layer", label: "Edge & API Gateway" },
  api: { id: "services-layer", label: "Backend Services & APIs" },
  domain: { id: "domain-layer", label: "Domain Core" },
  queue: { id: "messaging-layer", label: "Messaging & Event Bus" },
  cache: { id: "cache-layer", label: "Caching & Fast State" },
  database: { id: "storage-layer", label: "Databases & Storage" },
  adapter: { id: "adapters-layer", label: "Infrastructure Adapters" },
  infra: { id: "infra-containers", label: "Infrastructure & Containers" },
  external: { id: "external-layer", label: "External Services" },
  module: { id: "components-layer", label: "Components" },
};

const NODE_KIND_SET: ReadonlySet<string> = new Set(ARCHITECTURE_NODE_KINDS);

const COLUMNS_PER_LANE = 4;
const NODE_WIDTH = 228;
const NODE_HEIGHT = 72;
const NODE_GAP_X = 28;
const NODE_GAP_Y = 24;
const LANE_PADDING_X = 24;
const LANE_HEADER_HEIGHT = 38;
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

function escapeHtmlFragment(rawValue: string): string {
  return rawValue.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function unescapeXmlOnce(rawValue: string): string {
  return rawValue
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function stripHtmlTagsToText(htmlValue: string): string {
  const withoutLineBreaks = htmlValue
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:div|p|li|tr)>/gi, " ");

  return unescapeXmlOnce(withoutLineBreaks.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function unescapeXmlAndHtml(rawValue: string): string {
  return stripHtmlTagsToText(unescapeXmlOnce(rawValue));
}

function parseCellLabelAndSubtitle(rawXmlAttrValue: string): {
  readonly label: string;
  readonly subtitle?: string;
} {
  const decodedHtml = unescapeXmlOnce(rawXmlAttrValue);
  const subtitlePattern = /<div\s+data-xim-sub="1"[^>]*>([\s\S]*?)<\/div>/i;
  const subMatch = subtitlePattern.exec(decodedHtml);
  if (subMatch === null) {
    return { label: stripHtmlTagsToText(decodedHtml) };
  }

  const subtitleText = stripHtmlTagsToText(subMatch[1] ?? "");
  const labelHtml = decodedHtml.replace(subtitlePattern, "");
  const labelText = stripHtmlTagsToText(labelHtml);
  return {
    label: labelText,
    subtitle: subtitleText.length > 0 ? subtitleText : undefined,
  };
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

function parseNodeKind(rawKind: string | undefined): ArchitectureNodeKind | undefined {
  if (rawKind === undefined || !NODE_KIND_SET.has(rawKind)) {
    return undefined;
  }
  for (const kind of ARCHITECTURE_NODE_KINDS) {
    if (kind === rawKind) {
      return kind;
    }
  }
  return undefined;
}

function readStyleProperty(style: string, key: string): string | undefined {
  const entries = style.split(";");
  const prefix = `${key}=`;
  for (const entry of entries) {
    if (entry.startsWith(prefix)) {
      const value = entry.slice(prefix.length).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

function buildNodeCardStyle(
  effectiveKind: ArchitectureNodeKind,
  techSlug?: ArchitectureTechSlug,
): string {
  const visual =
    techSlug !== undefined
      ? getArchitectureTechVisual(techSlug)
      : getKindFallbackVisual(effectiveKind);

  const styleParts = [
    "shape=label",
    "whiteSpace=wrap",
    "html=1",
    "rounded=1",
    "arcSize=14",
    "shadow=1",
    "strokeWidth=1.8",
    `fillColor=${visual.cardFillColor}`,
    `strokeColor=${visual.accentColor}`,
    "fontColor=#0F172A",
    "fontSize=12",
    `image=${visual.svgDataUri}`,
    "imageWidth=36",
    "imageHeight=36",
    "imageAlign=left",
    "imageVerticalAlign=middle",
    "spacing=8",
    "spacingLeft=46",
    "spacingRight=10",
    "align=left",
    "verticalAlign=middle",
    `ximKind=${effectiveKind}`,
  ];

  if (techSlug !== undefined) {
    styleParts.push(`ximTech=${techSlug}`);
  }

  return `${styleParts.join(";")};`;
}

function buildNodeHtmlValue(label: string, subtitle?: string): string {
  const safeTitle = `<b>${escapeHtmlFragment(label)}</b>`;
  if (subtitle === undefined || subtitle.trim().length === 0) {
    return safeTitle;
  }
  const safeSub = escapeHtmlFragment(subtitle.trim());
  return `<div>${safeTitle}</div><div data-xim-sub="1" style="font-size:10px;color:#475569;margin-top:2px;">${safeSub}</div>`;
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
    const effectiveLayerKind = layer.kind ?? "module";
    const lanePalette = resolvePalette(effectiveLayerKind);
    const isInfraLayer = effectiveLayerKind === "infra";
    const laneStyleParts = [
      "swimlane",
      "horizontal=1",
      `startSize=${LANE_HEADER_HEIGHT}`,
      "rounded=1",
      "arcSize=6",
      "whiteSpace=wrap",
      "html=1",
      `fillColor=${lanePalette.headerFill}`,
      `swimlaneFillColor=${lanePalette.bodyFill}`,
      `strokeColor=${lanePalette.stroke}`,
      "strokeWidth=1.5",
      `fontColor=${lanePalette.headerText}`,
      "fontStyle=1",
      "fontSize=13",
      `ximKind=${effectiveLayerKind}`,
    ];
    if (isInfraLayer) {
      laneStyleParts.push("dashed=1", "dashPattern=8 4");
    }
    const laneStyle = `${laneStyleParts.join(";")};`;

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

      const effectiveNodeKind = node.kind ?? effectiveLayerKind;
      const resolvedTech =
        normalizeTechSlug(node.tech) ??
        inferTechSlugFromText(node.label) ??
        inferTechSlugFromText(node.subtitle ?? "");
      const nodeStyle = buildNodeCardStyle(effectiveNodeKind, resolvedTech);
      const htmlValue = buildNodeHtmlValue(node.label, node.subtitle);

      cellXmlLines.push(
        `        <mxCell id="${escapeXml(nodeCellId)}" value="${escapeXml(htmlValue)}" style="${nodeStyle}" vertex="1" parent="${escapeXml(laneCellId)}">`,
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
      "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#475569;strokeWidth=1.5;endArrow=block;endFill=1;labelBackgroundColor=#FFFFFF;";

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

export function buildDrawioCustomLibraryEntries(): readonly DrawioCustomLibraryEntry[] {
  return listArchitectureTechVisuals().map((visual) => {
    const cellStyle = buildNodeCardStyle(visual.defaultKind, visual.slug);
    const cellValue = escapeXml(buildNodeHtmlValue(visual.displayName, visual.slug));
    const xml = [
      "<mxGraphModel>",
      "<root>",
      '<mxCell id="0"/>',
      '<mxCell id="1" parent="0"/>',
      `<mxCell id="2" value="${cellValue}" style="${cellStyle}" vertex="1" parent="1">`,
      `<mxGeometry width="${NODE_WIDTH}" height="${NODE_HEIGHT}" as="geometry"/>`,
      "</mxCell>",
      "</root>",
      "</mxGraphModel>",
    ].join("");

    return {
      title: visual.displayName,
      w: NODE_WIDTH,
      h: NODE_HEIGHT,
      xml,
    };
  });
}

export function renderDrawioCustomLibraryXml(): string {
  const entries = buildDrawioCustomLibraryEntries();
  return `<mxlibrary>${JSON.stringify(entries)}</mxlibrary>`;
}

export function appendTechNodeToDiagram(
  spec: ArchitectureDiagramSpec,
  techSlug: ArchitectureTechSlug,
  customLabel?: string,
): ArchitectureDiagramSpec {
  const visual = getArchitectureTechVisual(techSlug);
  const targetKind = visual.defaultKind;
  const label =
    customLabel !== undefined && customLabel.trim().length > 0
      ? customLabel.trim()
      : visual.displayName;

  const existingLayer = spec.layers.find((layer) => layer.kind === targetKind);
  const layers: ArchitectureLayerSpec[] = [...spec.layers];
  let layerId: string;

  if (existingLayer !== undefined) {
    layerId = existingLayer.id;
  } else {
    const defaultLayer = DEFAULT_LAYER_BY_KIND[targetKind];
    const hasIdCollision = layers.some((layer) => layer.id === defaultLayer.id);
    layerId = hasIdCollision ? `${defaultLayer.id}-${layers.length + 1}` : defaultLayer.id;
    layers.push({
      id: layerId,
      label: defaultLayer.label,
      kind: targetKind,
    });
  }

  const existingNodeIds = new Set(spec.nodes.map((node) => node.id));
  let suffix = 1;
  let candidateId = `${techSlug}-${suffix}`;
  while (existingNodeIds.has(candidateId)) {
    suffix += 1;
    candidateId = `${techSlug}-${suffix}`;
  }

  const newNode: ArchitectureNodeSpec = {
    id: candidateId,
    label,
    layerId,
    kind: targetKind,
    tech: techSlug,
  };

  return {
    title: spec.title,
    layers,
    nodes: [...spec.nodes, newNode],
    edges: [...spec.edges],
  };
}

interface RawMxCell {
  readonly id: string;
  readonly rawValue: string;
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
  if (/\b(?:domain|core|entity|entities|model|aggregate)\b/.test(lower)) {
    return "domain";
  }
  if (/\b(?:gateway|edge|ingress|load\s+balancer|nginx|proxy|cdn|auth)\b/.test(lower)) {
    return "gateway";
  }
  if (/\b(?:queue|event|kafka|rabbitmq|broker|bus|stream|worker|pubsub)\b/.test(lower)) {
    return "queue";
  }
  if (/\b(?:redis|cache|memcached|valkey)\b/.test(lower)) {
    return "cache";
  }
  if (/\b(?:docker|kubernetes|k8s|container|cluster|infra|infrastructure|runtime)\b/.test(lower)) {
    return "infra";
  }
  if (/\b(?:frontend|web|ui|client|react|vue|angular|svelte|next)\b/.test(lower)) {
    return "frontend";
  }
  if (/\b(?:database|db|postgres|postgresql|mysql|mongo|mongodb|storage|sql|s3)\b/.test(lower)) {
    return "database";
  }
  if (/\b(?:adapter|repository|repo)\b/.test(lower)) {
    return "adapter";
  }
  if (/\b(?:api|cli|mcp|controller|http|server|route|service|grpc|graphql)\b/.test(lower)) {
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
      const rawValue = readXmlAttribute(attrs, "value");
      cells.push({
        id,
        rawValue,
        value: unescapeXmlAndHtml(rawValue),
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
      const explicitKind = parseNodeKind(readStyleProperty(cell.style, "ximKind"));
      layers.push({
        id: cell.id,
        label,
        kind: explicitKind ?? inferNodeKindFromText(label),
      });
    }
  }

  const nodes: ArchitectureNodeSpec[] = [];
  const validNodeIds = new Set<string>();
  for (const cell of vertexCells) {
    if (layerIds.has(cell.id)) {
      continue;
    }
    const { label: parsedLabel, subtitle } = parseCellLabelAndSubtitle(cell.rawValue);
    const label = parsedLabel.length > 0 ? parsedLabel : cell.id;
    const layerId = layerIds.has(cell.parent) ? cell.parent : undefined;
    const explicitKind = parseNodeKind(readStyleProperty(cell.style, "ximKind"));
    const explicitTech = normalizeTechSlug(readStyleProperty(cell.style, "ximTech"));
    const resolvedTech =
      explicitTech ?? inferTechSlugFromText(label) ?? inferTechSlugFromText(subtitle ?? "");

    nodes.push({
      id: cell.id,
      label,
      layerId,
      kind: explicitKind ?? inferNodeKindFromText(label),
      tech: resolvedTech,
      subtitle,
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

function formatNodeBullet(node: ArchitectureNodeSpec): string {
  const techTag = node.tech !== undefined && node.tech.length > 0 ? ` \`[${node.tech}]\`` : "";
  const subTag =
    node.subtitle !== undefined && node.subtitle.trim().length > 0
      ? ` — ${node.subtitle.trim()}`
      : "";
  return `- **${node.label}**${techTag}${subTag}`;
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
        lines.push(formatNodeBullet(node));
      }
    }
    lines.push("");
  }

  const ungrouped = spec.nodes.filter((node) => !groupedNodeIds.has(node.id));
  if (ungrouped.length > 0) {
    lines.push("## Components");
    for (const node of ungrouped) {
      lines.push(formatNodeBullet(node));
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
