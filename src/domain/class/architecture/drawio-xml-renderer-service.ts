import { xmlTextService } from "../foundation/xml-text-service.js";
import {
  DEFAULT_LAYER_BY_KIND,
  type ArchitectureDiagramSpec,
  type ArchitectureEdgeSpec,
  type ArchitectureLayerSpec,
  type ArchitectureNodeKind,
  type ArchitectureNodeSpec,
  type DrawioCustomLibraryEntry,
} from "../../model/architecture-diagram.js";
import type {
  CorridorBounds,
  GridEdgeInput,
  GridNodePlacement,
  GridRoutingPlan,
  PositionedBoxRect,
} from "../../model/diagram-layout.js";
import { architecturePaletteService } from "./architecture-palette-service.js";
import type { ArchitectureTechSlug } from "../../model/architecture-tech.js";
import { architectureTechService } from "./architecture-tech-service.js";
import { drawioUmlRendererService } from "./drawio-uml-renderer-service.js";
import { orthogonalEdgeRouterService } from "./orthogonal-edge-router-service.js";

const COLUMNS_PER_LANE = 4;
const NODE_WIDTH = 228;
const NODE_HEIGHT = 72;
const BASE_ALLEY_WIDTH = 68;
const BASE_OUTER_PAD_X = 48;
const LANE_HEADER_HEIGHT = 38;
const LANE_TOP_INNER_PAD = 28;
const BASE_INTRA_ROW_GAP = 44;
const BASE_INTER_LANE_GAP = 64;
const BASE_LANE_BOTTOM_PAD = 28;
const CANVAS_ORIGIN_X = 40;
const CANVAS_ORIGIN_Y = 40;
const MIN_PAGE_HEIGHT = 600;
const PAGE_BOTTOM_MARGIN = 60;

const UNASSIGNED_LAYER_SPEC: ArchitectureLayerSpec = {
  id: "unassigned-components",
  label: "Components",
  kind: "module",
};

const CROSS_LAYER_EDGE_STYLE =
  "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=10;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#334155;strokeWidth=1.6;endArrow=block;endFill=1;labelBackgroundColor=#FFFFFF;";

const INTRA_LAYER_EDGE_STYLE =
  "edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=10;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#64748B;strokeWidth=1.3;dashed=1;dashPattern=4 3;endArrow=open;endFill=0;labelBackgroundColor=#FFFFFF;";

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
  const techExtra = techSlug !== undefined ? `ximTech=${techSlug};` : "";
  return `shape=label;whiteSpace=wrap;html=1;rounded=1;arcSize=14;shadow=1;strokeWidth=1.8;fillColor=${visual.cardFillColor};strokeColor=${visual.accentColor};fontColor=#0F172A;fontSize=12;image=${visual.svgDataUri};imageWidth=36;imageHeight=36;imageAlign=left;imageVerticalAlign=middle;spacing=8;spacingLeft=46;spacingRight=10;align=left;verticalAlign=middle;ximKind=${effectiveKind};${techExtra}`;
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
  const infraExtra = effectiveLayerKind === "infra" ? "dashed=1;dashPattern=8 4;" : "";
  return `swimlane;horizontal=1;startSize=${LANE_HEADER_HEIGHT};rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=${lanePalette.headerFill};swimlaneFillColor=${lanePalette.bodyFill};strokeColor=${lanePalette.stroke};strokeWidth=1.5;fontColor=${lanePalette.headerText};fontStyle=1;fontSize=13;ximKind=${effectiveLayerKind};${infraExtra}`;
};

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

const findOtherEndpoint = (edge: ArchitectureEdgeSpec, nodeId: string): string | undefined => {
  if (edge.from === nodeId) {
    return edge.to;
  }
  return edge.to === nodeId ? edge.from : undefined;
};

const computeUpperNeighborAverage = (
  nodeId: string,
  edges: readonly ArchitectureEdgeSpec[],
  placedColById: ReadonlyMap<string, number>,
): number => {
  let sum = 0;
  let count = 0;
  for (const edge of edges) {
    const otherId = findOtherEndpoint(edge, nodeId);
    if (otherId === undefined) {
      continue;
    }
    const col = placedColById.get(otherId);
    if (col !== undefined) {
      sum += col;
      count += 1;
    }
  }
  return count > 0 ? sum / count : Number.POSITIVE_INFINITY;
};

const buildIntraLaneGraph = (
  laneNodes: readonly ArchitectureNodeSpec[],
  allEdges: readonly ArchitectureEdgeSpec[],
): { readonly inDegree: Map<string, number>; readonly intraOut: Map<string, string[]> } => {
  const laneNodeIds = new Set(laneNodes.map((node) => node.id));
  const inDegree = new Map<string, number>();
  const intraOut = new Map<string, string[]>();
  for (const node of laneNodes) {
    inDegree.set(node.id, 0);
    intraOut.set(node.id, []);
  }
  for (const edge of allEdges) {
    if (edge.from === edge.to || !laneNodeIds.has(edge.from) || !laneNodeIds.has(edge.to)) {
      continue;
    }
    const targets = intraOut.get(edge.from);
    if (targets !== undefined && !targets.includes(edge.to)) {
      targets.push(edge.to);
      inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
    }
  }
  return { inDegree, intraOut };
};

const orderNodesWithinLane = (
  laneNodes: readonly ArchitectureNodeSpec[],
  allEdges: readonly ArchitectureEdgeSpec[],
  placedColById: ReadonlyMap<string, number>,
): readonly ArchitectureNodeSpec[] => {
  if (laneNodes.length <= 1) {
    return laneNodes;
  }
  const originalIndex = new Map(laneNodes.map((node, idx) => [node.id, idx]));
  const { inDegree, intraOut } = buildIntraLaneGraph(laneNodes, allEdges);

  const compareReady = (leftId: string, rightId: string): number => {
    const leftAvg = computeUpperNeighborAverage(leftId, allEdges, placedColById);
    const rightAvg = computeUpperNeighborAverage(rightId, allEdges, placedColById);
    if (leftAvg !== rightAvg) {
      return leftAvg - rightAvg;
    }
    return (originalIndex.get(leftId) ?? 0) - (originalIndex.get(rightId) ?? 0);
  };

  const ready = laneNodes
    .map((node) => node.id)
    .filter((id) => (inDegree.get(id) ?? 0) === 0)
    .sort(compareReady);

  const orderedIds: string[] = [];
  const emitted = new Set<string>();
  while (ready.length > 0) {
    const nextId = ready.shift();
    if (nextId === undefined || emitted.has(nextId)) {
      continue;
    }
    emitted.add(nextId);
    orderedIds.push(nextId);
    for (const targetId of intraOut.get(nextId) ?? []) {
      const remaining = (inDegree.get(targetId) ?? 1) - 1;
      inDegree.set(targetId, remaining);
      if (remaining === 0 && !emitted.has(targetId)) {
        ready.push(targetId);
        ready.sort(compareReady);
      }
    }
  }

  for (const node of laneNodes) {
    if (!emitted.has(node.id)) {
      orderedIds.push(node.id);
    }
  }

  const nodeById = new Map(laneNodes.map((node) => [node.id, node]));
  return orderedIds
    .map((id) => nodeById.get(id))
    .filter((node): node is ArchitectureNodeSpec => node !== undefined);
};

interface PreparedLane {
  readonly layer: ArchitectureLayerSpec;
  readonly nodes: readonly ArchitectureNodeSpec[];
  readonly startGlobalRow: number;
  readonly rowCount: number;
}

const renderSingleNodeCell = (
  node: ArchitectureNodeSpec,
  laneCellId: string,
  effectiveLayerKind: ArchitectureNodeKind,
  nodeRelX: number,
  nodeRelY: number,
): { readonly cellId: string; readonly lines: readonly string[] } => {
  const nodeCellId = toSafeCellId("node", node.id);
  const effectiveNodeKind = node.kind ?? effectiveLayerKind;
  const resolvedTech =
    architectureTechService.normalizeTechSlug(node.tech) ??
    architectureTechService.inferTechSlugFromText(node.label) ??
    architectureTechService.inferTechSlugFromText(node.subtitle ?? "");
  const nodeStyle = buildNodeCardStyle(effectiveNodeKind, resolvedTech);
  const htmlValue = buildNodeHtmlValue(node.label, node.subtitle);
  return {
    cellId: nodeCellId,
    lines: [
      `        <mxCell id="${xmlTextService.escapeXml(nodeCellId)}" value="${xmlTextService.escapeXml(htmlValue)}" style="${nodeStyle}" vertex="1" parent="${xmlTextService.escapeXml(laneCellId)}">`,
      `          <mxGeometry x="${nodeRelX}" y="${nodeRelY}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" as="geometry" />`,
      "        </mxCell>",
    ],
  };
};

const prepareLanesAndPlacements = (
  spec: ArchitectureDiagramSpec,
): {
  readonly preparedLanes: readonly PreparedLane[];
  readonly placements: readonly GridNodePlacement[];
  readonly nodeLayerById: ReadonlyMap<string, string>;
  readonly totalGlobalRows: number;
} => {
  const declaredLayerIds = new Set(spec.layers.map((layer) => layer.id));
  const unassignedNodes = spec.nodes.filter(
    (node) => node.layerId === undefined || !declaredLayerIds.has(node.layerId),
  );
  const effectiveLayers: ArchitectureLayerSpec[] = [...spec.layers];
  if (unassignedNodes.length > 0) {
    effectiveLayers.push(UNASSIGNED_LAYER_SPEC);
  }

  const preparedLanes: PreparedLane[] = [];
  const placements: GridNodePlacement[] = [];
  const placedColById = new Map<string, number>();
  const nodeLayerById = new Map<string, string>();
  let totalGlobalRows = 0;

  for (const layer of effectiveLayers) {
    const rawLaneNodes =
      layer.id === UNASSIGNED_LAYER_SPEC.id
        ? unassignedNodes
        : spec.nodes.filter((node) => node.layerId === layer.id);
    const orderedNodes = orderNodesWithinLane(rawLaneNodes, spec.edges, placedColById);
    const rowCount = Math.max(1, Math.ceil(orderedNodes.length / COLUMNS_PER_LANE));
    preparedLanes.push({
      layer,
      nodes: orderedNodes,
      startGlobalRow: totalGlobalRows,
      rowCount,
    });
    for (let idx = 0; idx < orderedNodes.length; idx += 1) {
      const node = orderedNodes[idx];
      if (node === undefined) {
        continue;
      }
      const col = idx % COLUMNS_PER_LANE;
      const globalRow = totalGlobalRows + Math.floor(idx / COLUMNS_PER_LANE);
      placedColById.set(node.id, col);
      nodeLayerById.set(node.id, layer.id);
      placements.push({ id: node.id, globalRow, col, width: NODE_WIDTH, height: NODE_HEIGHT });
    }
    totalGlobalRows += rowCount;
  }

  return { preparedLanes, placements, nodeLayerById, totalGlobalRows };
};

const computeLaneRowOffsets = (
  lane: PreparedLane,
  laneY: number,
  routingPlan: GridRoutingPlan,
  corridors: CorridorBounds[],
  rowBypassTops: number[],
): { readonly rowRelY: readonly number[]; readonly laneHeight: number } => {
  const rowRelY: number[] = [];
  let relCursorY = LANE_HEADER_HEIGHT + LANE_TOP_INNER_PAD;

  for (let localRow = 0; localRow < lane.rowCount; localRow += 1) {
    const globalRow = lane.startGlobalRow + localRow;
    rowRelY.push(relCursorY);
    const absRowBottom = laneY + relCursorY + NODE_HEIGHT;
    rowBypassTops[globalRow] = absRowBottom;
    const bypassCount = routingPlan.rowBypassTrackCounts[globalRow] ?? 0;
    const bypassExtra = bypassCount > 0 ? 16 + bypassCount * 8 : 0;

    if (localRow < lane.rowCount - 1) {
      const nextCorridorIdx = globalRow + 1;
      const intraGap = Math.max(
        BASE_INTRA_ROW_GAP,
        24 + (routingPlan.corridorTrackCounts[nextCorridorIdx] ?? 0) * 9,
      );
      corridors[nextCorridorIdx] = {
        topY: absRowBottom + bypassExtra + 2,
        bottomY: absRowBottom + bypassExtra + intraGap - 2,
      };
      relCursorY += NODE_HEIGHT + bypassExtra + intraGap;
    } else {
      relCursorY += NODE_HEIGHT + bypassExtra + BASE_LANE_BOTTOM_PAD;
    }
  }

  return { rowRelY, laneHeight: relCursorY };
};

const renderPrimaryArchitectureCells = (
  spec: ArchitectureDiagramSpec,
): {
  readonly cellLines: readonly string[];
  readonly pageWidth: number;
  readonly pageHeight: number;
} => {
  const { preparedLanes, placements, nodeLayerById, totalGlobalRows } =
    prepareLanesAndPlacements(spec);
  const edgeInputs: GridEdgeInput[] = spec.edges.map((edge, idx) => ({
    id: `edge-${idx + 1}`,
    from: edge.from,
    to: edge.to,
  }));
  const edgeSpecById = new Map(spec.edges.map((edge, idx) => [`edge-${idx + 1}`, edge]));
  const routingPlan = orthogonalEdgeRouterService.planGridCorridors(
    placements,
    edgeInputs,
    COLUMNS_PER_LANE,
    Math.max(1, totalGlobalRows),
  );

  const {
    colRelX,
    alleyBounds,
    totalWidth: laneWidth,
  } = orthogonalEdgeRouterService.computeGridColumns(
    {
      maxCols: COLUMNS_PER_LANE,
      cellWidth: NODE_WIDTH,
      outerPad: BASE_OUTER_PAD_X,
      baseAlley: BASE_ALLEY_WIDTH,
      originX: CANVAS_ORIGIN_X,
    },
    routingPlan.alleyTrackCounts,
  );
  const corridors: CorridorBounds[] = new Array<CorridorBounds>(Math.max(1, totalGlobalRows) + 1);
  corridors[0] = { topY: Math.max(8, CANVAS_ORIGIN_Y - 26), bottomY: CANVAS_ORIGIN_Y - 4 };
  const rowBypassTops: number[] = new Array<number>(Math.max(1, totalGlobalRows)).fill(0);
  const boxesById = new Map<string, PositionedBoxRect>();
  const nodeToCellId = new Map<string, string>();
  const cellLines: string[] = ['        <mxCell id="0" />', '        <mxCell id="1" parent="0" />'];
  let currentLaneY = CANVAS_ORIGIN_Y;

  for (const lane of preparedLanes) {
    const laneCellId = toSafeCellId("layer", lane.layer.id);
    const effectiveLayerKind = lane.layer.kind ?? "module";
    const { rowRelY, laneHeight } = computeLaneRowOffsets(
      lane,
      currentLaneY,
      routingPlan,
      corridors,
      rowBypassTops,
    );

    cellLines.push(
      `        <mxCell id="${xmlTextService.escapeXml(laneCellId)}" value="${xmlTextService.escapeXml(lane.layer.label)}" style="${buildSwimlaneStyle(effectiveLayerKind)}" vertex="1" parent="1">`,
      `          <mxGeometry x="${CANVAS_ORIGIN_X}" y="${currentLaneY}" width="${laneWidth}" height="${laneHeight}" as="geometry" />`,
      "        </mxCell>",
    );

    for (let idx = 0; idx < lane.nodes.length; idx += 1) {
      const node = lane.nodes[idx];
      if (node === undefined) {
        continue;
      }
      const col = idx % COLUMNS_PER_LANE;
      const localRow = Math.floor(idx / COLUMNS_PER_LANE);
      const relX = colRelX[col] ?? BASE_OUTER_PAD_X;
      const relY = rowRelY[localRow] ?? LANE_HEADER_HEIGHT + LANE_TOP_INNER_PAD;
      const renderedNode = renderSingleNodeCell(node, laneCellId, effectiveLayerKind, relX, relY);
      nodeToCellId.set(node.id, renderedNode.cellId);
      boxesById.set(node.id, {
        id: node.id,
        x: CANVAS_ORIGIN_X + relX,
        y: currentLaneY + relY,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        globalRow: lane.startGlobalRow + localRow,
        col,
      });
      cellLines.push(...renderedNode.lines);
    }

    const interCorridorIdx = lane.startGlobalRow + lane.rowCount;
    const interGap = Math.max(
      BASE_INTER_LANE_GAP,
      28 + (routingPlan.corridorTrackCounts[interCorridorIdx] ?? 0) * 9,
    );
    corridors[interCorridorIdx] = {
      topY: currentLaneY + laneHeight + 4,
      bottomY: currentLaneY + laneHeight + interGap - 4,
    };
    currentLaneY += laneHeight + interGap;
  }

  const routedEdges = orthogonalEdgeRouterService.routeGridEdges(routingPlan, {
    boxesById,
    alleyBounds,
    corridors,
    rowBypassTops,
  });

  for (const routed of routedEdges) {
    const sourceCellId = nodeToCellId.get(routed.from);
    const targetCellId = nodeToCellId.get(routed.to);
    if (sourceCellId === undefined || targetCellId === undefined) {
      continue;
    }
    const edgeSpec = edgeSpecById.get(routed.id);
    const edgeLabel =
      edgeSpec?.label !== undefined ? xmlTextService.escapeXml(edgeSpec.label.trim()) : "";
    const isIntraLayer = nodeLayerById.get(routed.from) === nodeLayerById.get(routed.to);
    const baseStyle = isIntraLayer ? INTRA_LAYER_EDGE_STYLE : CROSS_LAYER_EDGE_STYLE;
    const fullStyle = `${baseStyle}${orthogonalEdgeRouterService.buildPortStyleSuffix(routed)}`;
    cellLines.push(
      `        <mxCell id="${xmlTextService.escapeXml(routed.id)}" value="${edgeLabel}" style="${fullStyle}" edge="1" parent="1" source="${xmlTextService.escapeXml(sourceCellId)}" target="${xmlTextService.escapeXml(targetCellId)}">`,
      ...orthogonalEdgeRouterService.renderEdgeGeometryLines(routed.waypoints, "          "),
      "        </mxCell>",
    );
  }

  return {
    cellLines,
    pageWidth: laneWidth + CANVAS_ORIGIN_X * 2,
    pageHeight: Math.max(MIN_PAGE_HEIGHT, currentLaneY + PAGE_BOTTOM_MARGIN),
  };
};

const renderDrawioXml = (spec: ArchitectureDiagramSpec): string => {
  const normalizedTitle = validateArchitectureDiagramSpec(spec);
  const diagramBlocks: string[] = [];
  const shouldRenderPrimaryTab =
    spec.nodes.length > 0 || spec.umlPages === undefined || spec.umlPages.length === 0;

  if (shouldRenderPrimaryTab) {
    const { cellLines, pageWidth, pageHeight } = renderPrimaryArchitectureCells(spec);
    diagramBlocks.push(
      [
        `  <diagram id="xim-architecture" name="${xmlTextService.escapeXml(normalizedTitle)}">`,
        `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${pageWidth}" pageHeight="${pageHeight}" math="0" shadow="0">`,
        "      <root>",
        ...cellLines,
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
