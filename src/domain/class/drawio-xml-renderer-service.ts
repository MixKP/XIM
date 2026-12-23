import { xmlTextService } from "./xml-text-service.js";
import {
  DEFAULT_LAYER_BY_KIND,
  type ArchitectureDiagramSpec,
  type ArchitectureEdgeSpec,
  type ArchitectureLayerSpec,
  type ArchitectureNodeKind,
  type ArchitectureNodeSpec,
  type DrawioCustomLibraryEntry,
} from "../model/architecture-diagram.js";
import { architecturePaletteService } from "./architecture-palette-service.js";
import type { ArchitectureTechSlug } from "../model/architecture-tech.js";
import { architectureTechService } from "./architecture-tech-service.js";
import { drawioUmlRendererService } from "./drawio-uml-renderer-service.js";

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
const MIN_PAGE_HEIGHT = 600;
const PAGE_BOTTOM_MARGIN = 60;

const UNASSIGNED_LAYER_SPEC: ArchitectureLayerSpec = {
  id: "unassigned-components",
  label: "Components",
  kind: "module",
};

const DEFAULT_EDGE_STYLE =
  "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#475569;strokeWidth=1.5;endArrow=block;endFill=1;labelBackgroundColor=#FFFFFF;";

const DRAWIO_FILE_OPEN_TAG =
  '<mxfile host="xim" modified="2026-01-01T00:00:00.000Z" agent="xim" version="24.0.0">';

const toSafeCellId = (prefix: string, rawId: string): string => {
  const cleaned = rawId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-");
  return `${prefix}-${cleaned.length > 0 ? cleaned : "item"}`;
};

const buildNodeCardStyle = (
  effectiveKind: ArchitectureNodeKind,
  techSlug?: ArchitectureTechSlug,
): string => {
  const visual =
    techSlug !== undefined
      ? architectureTechService.getArchitectureTechVisual(techSlug)
      : architectureTechService.getKindFallbackVisual(effectiveKind);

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
};

const buildNodeHtmlValue = (label: string, subtitle?: string): string => {
  const safeTitle = `<b>${xmlTextService.escapeHtmlFragment(label)}</b>`;
  if (subtitle === undefined || subtitle.trim().length === 0) {
    return safeTitle;
  }
  const safeSub = xmlTextService.escapeHtmlFragment(subtitle.trim());
  return `<div>${safeTitle}</div><div data-xim-sub="1" style="font-size:10px;color:#475569;margin-top:2px;">${safeSub}</div>`;
};

const buildSwimlaneStyle = (effectiveLayerKind: ArchitectureNodeKind): string => {
  const lanePalette = architecturePaletteService.resolvePalette(effectiveLayerKind);
  const styleParts = [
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
  if (effectiveLayerKind === "infra") {
    styleParts.push("dashed=1", "dashPattern=8 4");
  }
  return `${styleParts.join(";")};`;
};

interface LaneCellRenderContext {
  readonly layer: ArchitectureLayerSpec;
  readonly laneNodes: readonly ArchitectureNodeSpec[];
  readonly laneWidth: number;
  readonly laneY: number;
  readonly nodeToCellId: Map<string, string>;
}

const validateArchitectureDiagramSpec = (spec: ArchitectureDiagramSpec): string => {
  const normalizedTitle = spec.title.trim();
  if (normalizedTitle.length === 0) {
    throw new Error("Architecture diagram title is required.");
  }
  const hasUmlPages = spec.umlPages !== undefined && spec.umlPages.length > 0;
  if (spec.nodes.length === 0 && !hasUmlPages) {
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

  return normalizedTitle;
};

const renderSwimlaneAndNodeCells = (
  ctx: LaneCellRenderContext,
): { readonly lines: readonly string[]; readonly nextLaneY: number } => {
  const rowCount = Math.max(1, Math.ceil(ctx.laneNodes.length / COLUMNS_PER_LANE));
  const laneHeight =
    LANE_HEADER_HEIGHT +
    NODE_GAP_Y +
    rowCount * NODE_HEIGHT +
    (rowCount - 1) * NODE_GAP_Y +
    LANE_PADDING_BOTTOM;

  const laneCellId = toSafeCellId("layer", ctx.layer.id);
  const effectiveLayerKind = ctx.layer.kind ?? "module";
  const laneStyle = buildSwimlaneStyle(effectiveLayerKind);

  const lines: string[] = [
    `        <mxCell id="${xmlTextService.escapeXml(laneCellId)}" value="${xmlTextService.escapeXml(ctx.layer.label)}" style="${laneStyle}" vertex="1" parent="1">`,
    `          <mxGeometry x="${CANVAS_ORIGIN_X}" y="${ctx.laneY}" width="${ctx.laneWidth}" height="${laneHeight}" as="geometry" />`,
    "        </mxCell>",
  ];

  for (let index = 0; index < ctx.laneNodes.length; index += 1) {
    const node = ctx.laneNodes[index];
    if (node === undefined) {
      continue;
    }
    const col = index % COLUMNS_PER_LANE;
    const row = Math.floor(index / COLUMNS_PER_LANE);
    const nodeX = LANE_PADDING_X + col * (NODE_WIDTH + NODE_GAP_X);
    const nodeY = LANE_HEADER_HEIGHT + NODE_GAP_Y + row * (NODE_HEIGHT + NODE_GAP_Y);
    const nodeCellId = toSafeCellId("node", node.id);
    ctx.nodeToCellId.set(node.id, nodeCellId);

    const effectiveNodeKind = node.kind ?? effectiveLayerKind;
    const resolvedTech =
      architectureTechService.normalizeTechSlug(node.tech) ??
      architectureTechService.inferTechSlugFromText(node.label) ??
      architectureTechService.inferTechSlugFromText(node.subtitle ?? "");
    const nodeStyle = buildNodeCardStyle(effectiveNodeKind, resolvedTech);
    const htmlValue = buildNodeHtmlValue(node.label, node.subtitle);

    lines.push(
      `        <mxCell id="${xmlTextService.escapeXml(nodeCellId)}" value="${xmlTextService.escapeXml(htmlValue)}" style="${nodeStyle}" vertex="1" parent="${xmlTextService.escapeXml(laneCellId)}">`,
      `          <mxGeometry x="${nodeX}" y="${nodeY}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" as="geometry" />`,
      "        </mxCell>",
    );
  }

  return { lines, nextLaneY: ctx.laneY + laneHeight + LANE_GAP_Y };
};

const renderDiagramEdgeCells = (
  edges: readonly ArchitectureEdgeSpec[],
  nodeToCellId: ReadonlyMap<string, string>,
): readonly string[] => {
  const lines: string[] = [];
  for (let index = 0; index < edges.length; index += 1) {
    const edge = edges[index];
    if (edge === undefined) {
      continue;
    }
    const sourceCellId = nodeToCellId.get(edge.from);
    const targetCellId = nodeToCellId.get(edge.to);
    if (sourceCellId === undefined || targetCellId === undefined) {
      continue;
    }
    const edgeCellId = `edge-${index + 1}`;
    const edgeLabel = edge.label !== undefined ? xmlTextService.escapeXml(edge.label.trim()) : "";

    lines.push(
      `        <mxCell id="${edgeCellId}" value="${edgeLabel}" style="${DEFAULT_EDGE_STYLE}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceCellId)}" target="${xmlTextService.escapeXml(targetCellId)}">`,
      '          <mxGeometry relative="1" as="geometry" />',
      "        </mxCell>",
    );
  }
  return lines;
};

const renderDrawioXml = (spec: ArchitectureDiagramSpec): string => {
  const normalizedTitle = validateArchitectureDiagramSpec(spec);

  const declaredLayerIds = new Set(spec.layers.map((layer) => layer.id));
  const unassignedNodes = spec.nodes.filter(
    (node) => node.layerId === undefined || !declaredLayerIds.has(node.layerId),
  );

  const effectiveLayers: ArchitectureLayerSpec[] = [...spec.layers];
  if (unassignedNodes.length > 0) {
    effectiveLayers.push(UNASSIGNED_LAYER_SPEC);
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
      layer.id === UNASSIGNED_LAYER_SPEC.id
        ? unassignedNodes
        : spec.nodes.filter((node) => node.layerId === layer.id);
    const rendered = renderSwimlaneAndNodeCells({
      layer,
      laneNodes,
      laneWidth,
      laneY: currentLaneY,
      nodeToCellId,
    });
    cellXmlLines.push(...rendered.lines);
    currentLaneY = rendered.nextLaneY;
  }

  cellXmlLines.push(...renderDiagramEdgeCells(spec.edges, nodeToCellId));

  const pageHeight = Math.max(MIN_PAGE_HEIGHT, currentLaneY + PAGE_BOTTOM_MARGIN);
  const pageWidth = laneWidth + CANVAS_ORIGIN_X * 2;

  const diagramBlocks: string[] = [];
  const shouldRenderPrimaryTab =
    spec.nodes.length > 0 || spec.umlPages === undefined || spec.umlPages.length === 0;
  if (shouldRenderPrimaryTab) {
    diagramBlocks.push(
      [
        `  <diagram id="xim-architecture" name="${xmlTextService.escapeXml(normalizedTitle)}">`,
        `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${pageWidth}" pageHeight="${pageHeight}" math="0" shadow="0">`,
        "      <root>",
        ...cellXmlLines,
        "      </root>",
        "    </mxGraphModel>",
        "  </diagram>",
      ].join("\n"),
    );
  }

  const umlPages = spec.umlPages ?? [];
  for (let index = 0; index < umlPages.length; index += 1) {
    const umlPage = umlPages[index];
    if (umlPage !== undefined) {
      diagramBlocks.push(drawioUmlRendererService.renderUmlDiagramTagXml(umlPage, index + 1));
    }
  }

  return [DRAWIO_FILE_OPEN_TAG, ...diagramBlocks, "</mxfile>", ""].join("\n");
};

const buildDrawioCustomLibraryEntries = (): readonly DrawioCustomLibraryEntry[] => {
  return architectureTechService.listArchitectureTechVisuals().map((visual) => {
    const cellStyle = buildNodeCardStyle(visual.defaultKind, visual.slug);
    const cellValue = xmlTextService.escapeXml(buildNodeHtmlValue(visual.displayName, visual.slug));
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
};

const renderDrawioCustomLibraryXml = (): string => {
  const entries = [
    ...buildDrawioCustomLibraryEntries(),
    ...drawioUmlRendererService.buildDrawioUmlLibraryEntries(),
  ];
  return `<mxlibrary>${JSON.stringify(entries)}</mxlibrary>`;
};

const appendTechNodeToDiagram = (
  spec: ArchitectureDiagramSpec,
  techSlug: ArchitectureTechSlug,
  customLabel?: string,
): ArchitectureDiagramSpec => {
  const visual = architectureTechService.getArchitectureTechVisual(techSlug);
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
    umlPages: spec.umlPages,
  };
};

class DrawioXmlRendererService {
  public renderDrawioXml(spec: ArchitectureDiagramSpec): string {
    return renderDrawioXml(spec);
  }

  public buildDrawioCustomLibraryEntries(): readonly DrawioCustomLibraryEntry[] {
    return buildDrawioCustomLibraryEntries();
  }

  public renderDrawioCustomLibraryXml(): string {
    return renderDrawioCustomLibraryXml();
  }

  public appendTechNodeToDiagram(
    spec: ArchitectureDiagramSpec,
    techSlug: ArchitectureTechSlug,
    customLabel?: string,
  ): ArchitectureDiagramSpec {
    return appendTechNodeToDiagram(spec, techSlug, customLabel);
  }
}

export const drawioXmlRendererService = new DrawioXmlRendererService();
