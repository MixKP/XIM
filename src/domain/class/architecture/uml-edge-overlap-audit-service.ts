import type { CodeScanFinding } from "../../model/code-scan.js";
import type { EdgeWaypoint } from "../../model/diagram-layout.js";
import { xmlTextService } from "../foundation/xml-text-service.js";
import { mxCellXmlService } from "./mx-cell-xml-service.js";

interface Segment2D {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

interface PolylineConflictSummary {
  readonly colinearCount: number;
  readonly crossingCount: number;
  readonly firstCrossing?: EdgeWaypoint;
}

interface RawVertexGeometry {
  readonly id: string;
  readonly parent: string;
  readonly style: string;
  readonly rawValue: string;
  readonly relX: number;
  readonly relY: number;
  readonly width: number;
  readonly height: number;
}

interface AbsoluteVertexRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
}

interface ParsedDrawioEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly style: string;
  readonly lineNumber: number;
  readonly snippet: string;
  readonly sourcePoint?: EdgeWaypoint;
  readonly targetPoint?: EdgeWaypoint;
  readonly waypoints: readonly EdgeWaypoint[];
}

interface ParsedDiagramTabBlock {
  readonly name: string;
  readonly innerXml: string;
  readonly startLine: number;
}

const EPS = 1.5;
const AXIS_TOL = 0.75;
const UML_TAB_NAME_PATTERN = /\buml\b/i;
const MX_CELL_BLOCK_PATTERN = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/g;
const MX_GEOMETRY_OPEN_PATTERN = /<mxGeometry\b([^>]*?)(?:\/>|>)/;
const POINTS_ARRAY_PATTERN = /<Array\b[^>]*\bas="points"[^>]*>([\s\S]*?)<\/Array>/;
const MX_POINT_TAG_PATTERN = /<mxPoint\b([^>]*?)\/>/g;
const BR_SPLIT_PATTERN = /<br\s*\/?>/i;
const STEREOTYPE_LINE_PATTERN = /^(?:«[^»]+»|<<[^>]+>>)$/;

const countLinesBefore = (text: string, endIndex: number): number => {
  let count = 1;
  for (let idx = 0; idx < endIndex && idx < text.length; idx += 1) {
    if (text.charCodeAt(idx) === 10) {
      count += 1;
    }
  }
  return count;
};

const parseFiniteNumber = (raw: string | undefined): number | undefined => {
  if (raw === undefined) {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const readNumericAttr = (tagBody: string, attrName: string): number | undefined => {
  return parseFiniteNumber(new RegExp(`\\b${attrName}="([^"]*)"`).exec(tagBody)?.[1]);
};

const readStyleNumber = (style: string, key: string): number | undefined => {
  return parseFiniteNumber(mxCellXmlService.readStyleProperty(style, key));
};

const cleanVertexLabel = (rawValue: string, fallbackId: string): string => {
  const lines = xmlTextService
    .unescapeXmlOnce(rawValue)
    .split(BR_SPLIT_PATTERN)
    .map((line) => xmlTextService.stripHtmlTagsToText(line).trim())
    .filter((line) => line.length > 0 && !STEREOTYPE_LINE_PATTERN.test(line));
  return lines[lines.length - 1] ?? fallbackId;
};

const splitDiagramTabBlocks = (rawXml: string): readonly ParsedDiagramTabBlock[] => {
  const tabs: ParsedDiagramTabBlock[] = [];
  let cursor = 0;

  while (cursor < rawXml.length) {
    const openStart = rawXml.indexOf("<diagram", cursor);
    const openEnd = openStart !== -1 ? rawXml.indexOf(">", openStart) : -1;
    const closeStart = openEnd !== -1 ? rawXml.indexOf("</diagram>", openEnd + 1) : -1;
    if (openStart === -1 || openEnd === -1 || closeStart === -1) {
      break;
    }
    const attrs = rawXml.slice(openStart + "<diagram".length, openEnd);
    const nameAttr = mxCellXmlService.readXmlAttribute(attrs, "name");
    tabs.push({
      name: nameAttr.length > 0 ? xmlTextService.unescapeXmlAndHtml(nameAttr) : "Architecture",
      innerXml: rawXml.slice(openEnd + 1, closeStart),
      startLine: countLinesBefore(rawXml, openEnd + 1),
    });
    cursor = closeStart + "</diagram>".length;
  }

  return tabs;
};

const extractPointFromAttrs = (attrs: string): EdgeWaypoint | undefined => {
  const x = readNumericAttr(attrs, "x");
  const y = readNumericAttr(attrs, "y");
  return x !== undefined && y !== undefined ? { x, y } : undefined;
};

const extractEdgePoints = (
  bodyXml: string,
): {
  readonly sourcePoint?: EdgeWaypoint;
  readonly targetPoint?: EdgeWaypoint;
  readonly waypoints: readonly EdgeWaypoint[];
} => {
  let sourcePoint: EdgeWaypoint | undefined;
  let targetPoint: EdgeWaypoint | undefined;
  const waypoints: EdgeWaypoint[] = [];

  const pointsArrayMatch = POINTS_ARRAY_PATTERN.exec(bodyXml);
  if (pointsArrayMatch?.[1] !== undefined) {
    MX_POINT_TAG_PATTERN.lastIndex = 0;
    let wpMatch: RegExpExecArray | null = MX_POINT_TAG_PATTERN.exec(pointsArrayMatch[1]);
    while (wpMatch !== null) {
      const pt = extractPointFromAttrs(wpMatch[1] ?? "");
      if (pt !== undefined) {
        waypoints.push(pt);
      }
      wpMatch = MX_POINT_TAG_PATTERN.exec(pointsArrayMatch[1]);
    }
  }

  MX_POINT_TAG_PATTERN.lastIndex = 0;
  let ptMatch: RegExpExecArray | null = MX_POINT_TAG_PATTERN.exec(bodyXml);
  while (ptMatch !== null) {
    const attrs = ptMatch[1] ?? "";
    const roleMatch = /\bas="([^"]*)"/.exec(attrs);
    if (roleMatch?.[1] === "sourcePoint") {
      sourcePoint = extractPointFromAttrs(attrs);
    } else if (roleMatch?.[1] === "targetPoint") {
      targetPoint = extractPointFromAttrs(attrs);
    }
    ptMatch = MX_POINT_TAG_PATTERN.exec(bodyXml);
  }

  return { sourcePoint, targetPoint, waypoints };
};

const isUmlVertexStyle = (style: string): boolean => {
  const lowerStyle = style.toLowerCase();
  return (
    lowerStyle.includes("ximuml=") ||
    lowerStyle.includes("shape=mxgraph.uml25.") ||
    lowerStyle.includes("childlayout=stacklayout") ||
    lowerStyle.includes("shape=umllifeline") ||
    lowerStyle.includes("shape=umlactor") ||
    lowerStyle.includes("shape=startstate") ||
    lowerStyle.includes("shape=endstate")
  );
};

const parseVertexGeometry = (
  id: string,
  attrs: string,
  body: string,
  style: string,
): RawVertexGeometry | undefined => {
  const geomMatch = MX_GEOMETRY_OPEN_PATTERN.exec(body);
  const geomAttrs = geomMatch?.[1] ?? "";
  const width = readNumericAttr(geomAttrs, "width") ?? 0;
  const height = readNumericAttr(geomAttrs, "height") ?? 0;
  if (width <= 0 || height <= 0) {
    return undefined;
  }
  return {
    id,
    parent: mxCellXmlService.readXmlAttribute(attrs, "parent"),
    style,
    rawValue: mxCellXmlService.readXmlAttribute(attrs, "value"),
    relX: readNumericAttr(geomAttrs, "x") ?? 0,
    relY: readNumericAttr(geomAttrs, "y") ?? 0,
    width,
    height,
  };
};

const parseEdgeCell = (
  id: string,
  attrs: string,
  body: string,
  lineNumber: number,
  style: string,
): ParsedDrawioEdge => {
  const extracted = extractEdgePoints(body);
  return {
    id,
    source: mxCellXmlService.readXmlAttribute(attrs, "source"),
    target: mxCellXmlService.readXmlAttribute(attrs, "target"),
    style,
    lineNumber,
    snippet: `<mxCell${attrs}>`.trim().slice(0, 140),
    sourcePoint: extracted.sourcePoint,
    targetPoint: extracted.targetPoint,
    waypoints: extracted.waypoints,
  };
};

const parseTabCells = (
  tab: ParsedDiagramTabBlock,
): {
  readonly vertices: ReadonlyMap<string, RawVertexGeometry>;
  readonly edges: readonly ParsedDrawioEdge[];
  readonly isUmlTab: boolean;
} => {
  const vertices = new Map<string, RawVertexGeometry>();
  const edges: ParsedDrawioEdge[] = [];
  let hasUmlStyleVertex = false;

  MX_CELL_BLOCK_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = MX_CELL_BLOCK_PATTERN.exec(tab.innerXml);
  while (match !== null) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const id = mxCellXmlService.readXmlAttribute(attrs, "id");
    const isContentCell = id.length > 0 && id !== "0" && id !== "1";
    if (isContentCell) {
      const style = mxCellXmlService.readXmlAttribute(attrs, "style");
      if (mxCellXmlService.readXmlAttribute(attrs, "vertex") === "1") {
        hasUmlStyleVertex = hasUmlStyleVertex || isUmlVertexStyle(style);
        const vertex = parseVertexGeometry(id, attrs, body, style);
        if (vertex !== undefined) {
          vertices.set(id, vertex);
        }
      } else if (mxCellXmlService.readXmlAttribute(attrs, "edge") === "1") {
        const lineNumber = tab.startLine + countLinesBefore(tab.innerXml, match.index) - 1;
        edges.push(parseEdgeCell(id, attrs, body, lineNumber, style));
      }
    }
    match = MX_CELL_BLOCK_PATTERN.exec(tab.innerXml);
  }

  return {
    vertices,
    edges,
    isUmlTab: hasUmlStyleVertex || UML_TAB_NAME_PATTERN.test(tab.name),
  };
};

const resolveAbsoluteVertices = (
  rawVertices: ReadonlyMap<string, RawVertexGeometry>,
): ReadonlyMap<string, AbsoluteVertexRect> => {
  const resolved = new Map<string, AbsoluteVertexRect>();

  for (const [id, vertex] of rawVertices.entries()) {
    let absX = vertex.relX;
    let absY = vertex.relY;
    let currentParent = vertex.parent;
    let depth = 0;

    while (
      currentParent.length > 0 &&
      currentParent !== "1" &&
      currentParent !== "0" &&
      depth < 8
    ) {
      const parentBox = rawVertices.get(currentParent);
      if (parentBox === undefined) {
        break;
      }
      absX += parentBox.relX;
      absY += parentBox.relY;
      currentParent = parentBox.parent;
      depth += 1;
    }

    resolved.set(id, {
      x: absX,
      y: absY,
      width: vertex.width,
      height: vertex.height,
      label: cleanVertexLabel(vertex.rawValue, id),
    });
  }

  return resolved;
};

const resolveFallbackFacePoint = (box: AbsoluteVertexRect, toward: EdgeWaypoint): EdgeWaypoint => {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: dx >= 0 ? box.x + box.width : box.x, y: cy };
  }
  return { x: cx, y: dy >= 0 ? box.y + box.height : box.y };
};

const resolveEndpoint = (
  explicitPoint: EdgeWaypoint | undefined,
  box: AbsoluteVertexRect | undefined,
  fracX: number | undefined,
  fracY: number | undefined,
  toward: EdgeWaypoint | undefined,
): EdgeWaypoint | undefined => {
  if (explicitPoint !== undefined) {
    return explicitPoint;
  }
  if (box === undefined) {
    return undefined;
  }
  if (fracX !== undefined && fracY !== undefined) {
    return { x: box.x + fracX * box.width, y: box.y + fracY * box.height };
  }
  if (toward !== undefined) {
    return resolveFallbackFacePoint(box, toward);
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const buildImplicitOrthogonalWaypoints = (
  start: EdgeWaypoint,
  end: EdgeWaypoint,
  exitX: number | undefined,
  entryX: number | undefined,
  exitY: number | undefined,
): readonly EdgeWaypoint[] => {
  const isHorizontalExit = exitX === 0 || exitX === 1;
  const isHorizontalEntry = entryX === 0 || entryX === 1;
  const isVerticalExit = exitY === 0 || exitY === 1;
  if (isHorizontalExit && isHorizontalEntry) {
    const midX = (start.x + end.x) / 2;
    return [
      { x: midX, y: start.y },
      { x: midX, y: end.y },
    ];
  }
  if (isVerticalExit && !isHorizontalEntry) {
    const midY = (start.y + end.y) / 2;
    return [
      { x: start.x, y: midY },
      { x: end.x, y: midY },
    ];
  }
  if (isHorizontalExit) {
    return [{ x: end.x, y: start.y }];
  }
  return [{ x: start.x, y: end.y }];
};

const reconstructEdgePolyline = (
  edge: ParsedDrawioEdge,
  vertices: ReadonlyMap<string, AbsoluteVertexRect>,
): readonly EdgeWaypoint[] => {
  const srcBox = vertices.get(edge.source);
  const tgtBox = vertices.get(edge.target);
  const exitX = readStyleNumber(edge.style, "exitX");
  const exitY = readStyleNumber(edge.style, "exitY");
  const entryX = readStyleNumber(edge.style, "entryX");
  const entryY = readStyleNumber(edge.style, "entryY");

  const firstWp = edge.waypoints[0];
  const lastWp = edge.waypoints[edge.waypoints.length - 1];
  const tgtCenter =
    tgtBox !== undefined
      ? { x: tgtBox.x + tgtBox.width / 2, y: tgtBox.y + tgtBox.height / 2 }
      : undefined;
  const srcCenter =
    srcBox !== undefined
      ? { x: srcBox.x + srcBox.width / 2, y: srcBox.y + srcBox.height / 2 }
      : undefined;

  const start = resolveEndpoint(edge.sourcePoint, srcBox, exitX, exitY, firstWp ?? tgtCenter);
  const end = resolveEndpoint(edge.targetPoint, tgtBox, entryX, entryY, lastWp ?? srcCenter);
  if (start === undefined || end === undefined) {
    return [];
  }

  if (edge.waypoints.length > 0) {
    return [start, ...edge.waypoints, end];
  }

  const isOrthogonal = edge.style.toLowerCase().includes("orthogonaledgestyle");
  if (isOrthogonal && Math.abs(start.x - end.x) > EPS && Math.abs(start.y - end.y) > EPS) {
    const implicitWaypoints = buildImplicitOrthogonalWaypoints(start, end, exitX, entryX, exitY);
    return [start, ...implicitWaypoints, end];
  }
  return [start, end];
};

const extractSegments = (polyline: readonly EdgeWaypoint[]): readonly Segment2D[] => {
  const segments: Segment2D[] = [];
  for (let idx = 0; idx + 1 < polyline.length; idx += 1) {
    const start = polyline[idx];
    const end = polyline[idx + 1];
    if (start === undefined || end === undefined) {
      continue;
    }
    if (Math.hypot(end.x - start.x, end.y - start.y) > EPS) {
      segments.push({ x1: start.x, y1: start.y, x2: end.x, y2: end.y });
    }
  }
  return segments;
};

const checkDiagonalInteriorCrossing = (a: Segment2D, b: Segment2D): EdgeWaypoint | undefined => {
  const dax = a.x2 - a.x1;
  const day = a.y2 - a.y1;
  const dbx = b.x2 - b.x1;
  const dby = b.y2 - b.y1;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) <= 1e-6) {
    return undefined;
  }
  const qpx = b.x1 - a.x1;
  const qpy = b.y1 - a.y1;
  const t = (qpx * dby - qpy * dbx) / denom;
  const u = (qpx * day - qpy * dax) / denom;
  if (t > 0.03 && t < 0.97 && u > 0.03 && u < 0.97) {
    return { x: a.x1 + t * dax, y: a.y1 + t * day };
  }
  return undefined;
};

const hasColinearIntervalOverlap = (
  coordA: number,
  coordB: number,
  spanA: readonly [number, number],
  spanB: readonly [number, number],
): boolean => {
  const overlap = Math.min(spanA[1], spanB[1]) - Math.max(spanA[0], spanB[0]);
  return Math.abs(coordA - coordB) < EPS && overlap > EPS;
};

const checkPerpendicularCrossing = (
  horizontalSegment: Segment2D,
  verticalSegment: Segment2D,
): { readonly kind: "none" | "crossing"; readonly point?: EdgeWaypoint } => {
  const hY = (horizontalSegment.y1 + horizontalSegment.y2) / 2;
  const vX = (verticalSegment.x1 + verticalSegment.x2) / 2;
  const isInside =
    vX > Math.min(horizontalSegment.x1, horizontalSegment.x2) + EPS &&
    vX < Math.max(horizontalSegment.x1, horizontalSegment.x2) - EPS &&
    hY > Math.min(verticalSegment.y1, verticalSegment.y2) + EPS &&
    hY < Math.max(verticalSegment.y1, verticalSegment.y2) - EPS;
  return isInside ? { kind: "crossing", point: { x: vX, y: hY } } : { kind: "none" };
};

const checkAxisAlignedPairConflict = (
  a: Segment2D,
  b: Segment2D,
): { readonly kind: "none" | "colinear" | "crossing"; readonly point?: EdgeWaypoint } => {
  const isHorizontalA = Math.abs(a.y2 - a.y1) <= AXIS_TOL;
  const isVerticalA = Math.abs(a.x2 - a.x1) <= AXIS_TOL;
  const isHorizontalB = Math.abs(b.y2 - b.y1) <= AXIS_TOL;
  const isVerticalB = Math.abs(b.x2 - b.x1) <= AXIS_TOL;

  if (isHorizontalA && isHorizontalB) {
    const isOverlap = hasColinearIntervalOverlap(
      (a.y1 + a.y2) / 2,
      (b.y1 + b.y2) / 2,
      [Math.min(a.x1, a.x2), Math.max(a.x1, a.x2)],
      [Math.min(b.x1, b.x2), Math.max(b.x1, b.x2)],
    );
    return isOverlap ? { kind: "colinear" } : { kind: "none" };
  }
  if (isVerticalA && isVerticalB) {
    const isOverlap = hasColinearIntervalOverlap(
      (a.x1 + a.x2) / 2,
      (b.x1 + b.x2) / 2,
      [Math.min(a.y1, a.y2), Math.max(a.y1, a.y2)],
      [Math.min(b.y1, b.y2), Math.max(b.y1, b.y2)],
    );
    return isOverlap ? { kind: "colinear" } : { kind: "none" };
  }
  if (isHorizontalA && isVerticalB) {
    return checkPerpendicularCrossing(a, b);
  }
  if (isVerticalA && isHorizontalB) {
    return checkPerpendicularCrossing(b, a);
  }

  const diagPoint = checkDiagonalInteriorCrossing(a, b);
  return diagPoint !== undefined ? { kind: "crossing", point: diagPoint } : { kind: "none" };
};

const countPolylinePairConflicts = (
  polyA: readonly EdgeWaypoint[],
  polyB: readonly EdgeWaypoint[],
): PolylineConflictSummary => {
  const segmentsA = extractSegments(polyA);
  const segmentsB = extractSegments(polyB);
  let colinearCount = 0;
  let crossingCount = 0;
  let firstCrossing: EdgeWaypoint | undefined;

  for (const segmentA of segmentsA) {
    for (const segmentB of segmentsB) {
      const outcome = checkAxisAlignedPairConflict(segmentA, segmentB);
      if (outcome.kind === "colinear") {
        colinearCount += 1;
      } else if (outcome.kind === "crossing") {
        crossingCount += 1;
        if (firstCrossing === undefined && outcome.point !== undefined) {
          firstCrossing = outcome.point;
        }
      }
    }
  }

  return { colinearCount, crossingCount, firstCrossing };
};

const scorePolylineSetConflicts = (polylines: ReadonlyArray<readonly EdgeWaypoint[]>): number => {
  let score = 0;
  for (let i = 0; i < polylines.length; i += 1) {
    const polyA = polylines[i];
    if (polyA === undefined || polyA.length < 2) {
      continue;
    }
    for (let j = i + 1; j < polylines.length; j += 1) {
      const polyB = polylines[j];
      if (polyB === undefined || polyB.length < 2) {
        continue;
      }
      const conflict = countPolylinePairConflicts(polyA, polyB);
      score += conflict.colinearCount * 10 + conflict.crossingCount;
    }
  }
  return score;
};

const formatEdgeEndpointLabel = (
  edge: ParsedDrawioEdge,
  vertices: ReadonlyMap<string, AbsoluteVertexRect>,
): string => {
  const srcName = vertices.get(edge.source)?.label ?? edge.source;
  const tgtName = vertices.get(edge.target)?.label ?? edge.target;
  return `${srcName} -> ${tgtName}`;
};

interface TabAuditContext {
  readonly filePath: string;
  readonly tabName: string;
  readonly vertices: ReadonlyMap<string, AbsoluteVertexRect>;
}

const buildConflictFinding = (
  context: TabAuditContext,
  edgeA: ParsedDrawioEdge,
  edgeB: ParsedDrawioEdge,
  conflict: PolylineConflictSummary,
): CodeScanFinding => {
  const labelA = formatEdgeEndpointLabel(edgeA, context.vertices);
  const labelB = formatEdgeEndpointLabel(edgeB, context.vertices);
  const message =
    conflict.colinearCount > 0
      ? `UML tab '${context.tabName}' has overlapping colinear connector segments between '${labelA}' (${edgeA.id}) and '${labelB}' (${edgeB.id}).`
      : `UML tab '${context.tabName}' has crossing connector lines between '${labelA}' (${edgeA.id}) and '${labelB}' (${edgeB.id}) at (${Math.round(conflict.firstCrossing?.x ?? 0)}, ${Math.round(conflict.firstCrossing?.y ?? 0)}).`;
  return {
    ruleId: "uml-overlapping-edges",
    category: "architecture",
    severity: "medium",
    filePath: context.filePath,
    lineNumber: edgeB.lineNumber,
    codeSnippet: edgeB.snippet,
    message,
    hint: "Separate port fractions (exitX/exitY/entryX/entryY), assign distinct alley/corridor tracks, or regenerate clean orthogonal routes via 'xim arch import --no-open'.",
  };
};

const auditTabUmlEdges = (
  filePath: string,
  tab: ParsedDiagramTabBlock,
  findings: CodeScanFinding[],
): void => {
  const { vertices: rawVertices, edges, isUmlTab } = parseTabCells(tab);
  if (!isUmlTab || edges.length < 2) {
    return;
  }

  const vertices = resolveAbsoluteVertices(rawVertices);
  const context: TabAuditContext = { filePath, tabName: tab.name, vertices };
  const edgePolylines = edges
    .map((edge) => ({ edge, polyline: reconstructEdgePolyline(edge, vertices) }))
    .filter((entry) => entry.polyline.length >= 2);

  for (let i = 0; i < edgePolylines.length; i += 1) {
    const itemA = edgePolylines[i];
    if (itemA === undefined) {
      continue;
    }
    for (let j = i + 1; j < edgePolylines.length; j += 1) {
      const itemB = edgePolylines[j];
      if (itemB === undefined) {
        continue;
      }
      const conflict = countPolylinePairConflicts(itemA.polyline, itemB.polyline);
      if (conflict.colinearCount > 0 || conflict.crossingCount > 0) {
        findings.push(buildConflictFinding(context, itemA.edge, itemB.edge, conflict));
      }
    }
  }
};

class UmlEdgeOverlapAuditService {
  public countPolylinePairConflicts(
    polyA: readonly EdgeWaypoint[],
    polyB: readonly EdgeWaypoint[],
  ): PolylineConflictSummary {
    return countPolylinePairConflicts(polyA, polyB);
  }

  public scorePolylineSetConflicts(polylines: ReadonlyArray<readonly EdgeWaypoint[]>): number {
    return scorePolylineSetConflicts(polylines);
  }

  public auditDrawioXmlUmlEdges(filePath: string, rawXml: string): readonly CodeScanFinding[] {
    const findings: CodeScanFinding[] = [];
    for (const tab of splitDiagramTabBlocks(rawXml)) {
      auditTabUmlEdges(filePath, tab, findings);
    }
    return findings;
  }
}

export const umlEdgeOverlapAuditService = new UmlEdgeOverlapAuditService();
