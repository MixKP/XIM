import type {
  AlleyBounds,
  CorridorBounds,
  EdgeWaypoint,
  GridColumnLayoutOptions,
  GridColumnLayoutResult,
  GridEdgeInput,
  GridGeometryContext,
  GridNodePlacement,
  GridRoutingPlan,
  GridRowLayoutOptions,
  GridRowLayoutResult,
  PlannedGridEdge,
  PositionedBoxRect,
  RoutedGridEdge,
} from "../model/diagram-layout.js";

type BoxFace = "top" | "bottom" | "left" | "right";

interface PortLeadEntry {
  readonly edgeId: string;
  readonly isSource: boolean;
  readonly sortKey: number;
}

const PORT_MIN_FRACTION = 0.18;
const PORT_SPAN_FRACTION = 0.64;
const HORIZONTAL_MIN_FRACTION = 0.35;
const HORIZONTAL_SPAN_FRACTION = 0.3;
const TRACK_EDGE_INSET = 10;
const ROW_BYPASS_STEP = 8;

const round2 = (value: number): number => {
  return Math.round(value * 100) / 100;
};

const round4 = (value: number): number => {
  return Math.round(value * 10000) / 10000;
};

const hasOccupiedColumnBetween = (
  row: number,
  colA: number,
  colB: number,
  occupiedByRow: ReadonlyMap<number, ReadonlySet<number>>,
): boolean => {
  const occupiedCols = occupiedByRow.get(row);
  if (occupiedCols === undefined) {
    return false;
  }
  const minCol = Math.min(colA, colB);
  const maxCol = Math.max(colA, colB);
  for (let col = minCol + 1; col < maxCol; col += 1) {
    if (occupiedCols.has(col)) {
      return true;
    }
  }
  return false;
};

const pickBestAlleyIndex = (
  srcCol: number,
  tgtCol: number,
  maxCols: number,
  alleyTrackCounts: readonly number[],
): number => {
  const ideal = (srcCol + tgtCol + 1) / 2;
  let bestAlley = Math.min(maxCols, Math.max(0, Math.round(ideal)));
  let bestScore = Number.POSITIVE_INFINITY;

  for (let alley = 0; alley <= maxCols; alley += 1) {
    const distance = Math.abs(alley - ideal);
    const load = alleyTrackCounts[alley] ?? 0;
    const isOuterPenalty = alley === 0 || alley === maxCols ? 0.6 : 0;
    const score = distance * 2 + load * 0.45 + isOuterPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestAlley = alley;
    }
  }
  return bestAlley;
};

const sortEdgesForDeterministicRouting = (
  edges: readonly GridEdgeInput[],
  placementById: ReadonlyMap<string, GridNodePlacement>,
): readonly GridEdgeInput[] => {
  return [...edges].sort((left, right) => {
    const ls = placementById.get(left.from);
    const lt = placementById.get(left.to);
    const rs = placementById.get(right.from);
    const rt = placementById.get(right.to);
    if (ls === undefined || lt === undefined || rs === undefined || rt === undefined) {
      return left.id < right.id ? -1 : 1;
    }
    if (ls.globalRow !== rs.globalRow) {
      return ls.globalRow - rs.globalRow;
    }
    if (ls.col !== rs.col) {
      return ls.col - rs.col;
    }
    if (lt.globalRow !== rt.globalRow) {
      return lt.globalRow - rt.globalRow;
    }
    return lt.col - rt.col;
  });
};

const planGridCorridors = (
  placements: readonly GridNodePlacement[],
  edges: readonly GridEdgeInput[],
  maxCols: number,
  totalGlobalRows: number,
): GridRoutingPlan => {
  const placementById = new Map(placements.map((item) => [item.id, item]));
  const occupiedByRow = new Map<number, Set<number>>();
  for (const item of placements) {
    let rowCols = occupiedByRow.get(item.globalRow);
    if (rowCols === undefined) {
      rowCols = new Set<number>();
      occupiedByRow.set(item.globalRow, rowCols);
    }
    rowCols.add(item.col);
  }

  const alleyTrackCounts = new Array<number>(maxCols + 1).fill(0);
  const corridorTrackCounts = new Array<number>(totalGlobalRows + 1).fill(0);
  const rowBypassTrackCounts = new Array<number>(Math.max(1, totalGlobalRows)).fill(0);
  const plannedEdges: PlannedGridEdge[] = [];

  for (const edge of sortEdgesForDeterministicRouting(edges, placementById)) {
    const src = placementById.get(edge.from);
    const tgt = placementById.get(edge.to);
    if (src === undefined || tgt === undefined || src.id === tgt.id) {
      continue;
    }
    const rowDiff = tgt.globalRow - src.globalRow;
    const isGoingDown = rowDiff > 0;
    const isGoingRight = tgt.col >= src.col;

    if (rowDiff === 0) {
      const isBlocked = hasOccupiedColumnBetween(src.globalRow, src.col, tgt.col, occupiedByRow);
      if (!isBlocked) {
        plannedEdges.push({
          id: edge.id,
          from: edge.from,
          to: edge.to,
          routeKind: "direct-horizontal",
          isGoingDown: false,
          isGoingRight,
          alleyIndex: -1,
          alleyTrackIndex: 0,
          departCorridorIndex: -1,
          departTrackIndex: 0,
          arriveCorridorIndex: -1,
          arriveTrackIndex: 0,
          rowBypassIndex: -1,
          rowBypassTrackIndex: 0,
        });
        continue;
      }
      const bypassTrackIndex = rowBypassTrackCounts[src.globalRow] ?? 0;
      rowBypassTrackCounts[src.globalRow] = bypassTrackIndex + 1;
      plannedEdges.push({
        id: edge.id,
        from: edge.from,
        to: edge.to,
        routeKind: "row-bypass",
        isGoingDown: false,
        isGoingRight,
        alleyIndex: -1,
        alleyTrackIndex: 0,
        departCorridorIndex: -1,
        departTrackIndex: 0,
        arriveCorridorIndex: -1,
        arriveTrackIndex: 0,
        rowBypassIndex: src.globalRow,
        rowBypassTrackIndex: bypassTrackIndex,
      });
      continue;
    }

    if (Math.abs(rowDiff) === 1) {
      const corridorIdx = Math.max(src.globalRow, tgt.globalRow);
      const trackIdx = corridorTrackCounts[corridorIdx] ?? 0;
      corridorTrackCounts[corridorIdx] = trackIdx + 1;
      plannedEdges.push({
        id: edge.id,
        from: edge.from,
        to: edge.to,
        routeKind: "adjacent-corridor",
        isGoingDown,
        isGoingRight,
        alleyIndex: -1,
        alleyTrackIndex: 0,
        departCorridorIndex: corridorIdx,
        departTrackIndex: trackIdx,
        arriveCorridorIndex: corridorIdx,
        arriveTrackIndex: trackIdx,
        rowBypassIndex: -1,
        rowBypassTrackIndex: 0,
      });
      continue;
    }

    const alleyIdx = pickBestAlleyIndex(src.col, tgt.col, maxCols, alleyTrackCounts);
    const alleyTrackIdx = alleyTrackCounts[alleyIdx] ?? 0;
    alleyTrackCounts[alleyIdx] = alleyTrackIdx + 1;

    const departCorridorIdx = isGoingDown ? src.globalRow + 1 : src.globalRow;
    const departTrackIdx = corridorTrackCounts[departCorridorIdx] ?? 0;
    corridorTrackCounts[departCorridorIdx] = departTrackIdx + 1;

    const arriveCorridorIdx = isGoingDown ? tgt.globalRow : tgt.globalRow + 1;
    const arriveTrackIdx = corridorTrackCounts[arriveCorridorIdx] ?? 0;
    corridorTrackCounts[arriveCorridorIdx] = arriveTrackIdx + 1;

    plannedEdges.push({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      routeKind: "alley-manhattan",
      isGoingDown,
      isGoingRight,
      alleyIndex: alleyIdx,
      alleyTrackIndex: alleyTrackIdx,
      departCorridorIndex: departCorridorIdx,
      departTrackIndex: departTrackIdx,
      arriveCorridorIndex: arriveCorridorIdx,
      arriveTrackIndex: arriveTrackIdx,
      rowBypassIndex: -1,
      rowBypassTrackIndex: 0,
    });
  }

  return {
    alleyTrackCounts,
    corridorTrackCounts,
    rowBypassTrackCounts,
    plannedEdges,
  };
};

const computeTrackPosition = (
  startBound: number,
  endBound: number,
  trackIndex: number,
  trackCount: number,
): number => {
  const usableStart = startBound + TRACK_EDGE_INSET;
  const usableEnd = endBound - TRACK_EDGE_INSET;
  if (usableEnd <= usableStart) {
    return round2((startBound + endBound) / 2);
  }
  if (trackCount <= 1) {
    return round2((usableStart + usableEnd) / 2);
  }
  const ratio = trackIndex / (trackCount - 1);
  return round2(usableStart + ratio * (usableEnd - usableStart));
};

const resolveEdgeFaces = (
  edge: PlannedGridEdge,
): { readonly exitFace: BoxFace; readonly entryFace: BoxFace } => {
  if (edge.routeKind === "direct-horizontal") {
    return edge.isGoingRight
      ? { exitFace: "right", entryFace: "left" }
      : { exitFace: "left", entryFace: "right" };
  }
  if (edge.routeKind === "row-bypass") {
    return { exitFace: "bottom", entryFace: "bottom" };
  }
  return edge.isGoingDown
    ? { exitFace: "bottom", entryFace: "top" }
    : { exitFace: "top", entryFace: "bottom" };
};

const computeAlleyTrackX = (
  edge: PlannedGridEdge,
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
): number => {
  const alley = geometry.alleyBounds[edge.alleyIndex];
  if (alley === undefined) {
    return 0;
  }
  const count = plan.alleyTrackCounts[edge.alleyIndex] ?? 1;
  return computeTrackPosition(alley.leftX, alley.rightX, edge.alleyTrackIndex, count);
};

const registerFaceLead = (
  faceGroups: Map<string, PortLeadEntry[]>,
  nodeId: string,
  face: BoxFace,
  entry: PortLeadEntry,
): void => {
  const key = `${nodeId}:${face}`;
  let bucket = faceGroups.get(key);
  if (bucket === undefined) {
    bucket = [];
    faceGroups.set(key, bucket);
  }
  bucket.push(entry);
};

const assignSpreadFractions = (
  faceGroups: ReadonlyMap<string, PortLeadEntry[]>,
): ReadonlyMap<string, number> => {
  const fractions = new Map<string, number>();
  for (const [groupKey, leads] of faceGroups.entries()) {
    const isHorizontalFace = groupKey.endsWith(":left") || groupKey.endsWith(":right");
    const minFrac = isHorizontalFace ? HORIZONTAL_MIN_FRACTION : PORT_MIN_FRACTION;
    const spanFrac = isHorizontalFace ? HORIZONTAL_SPAN_FRACTION : PORT_SPAN_FRACTION;
    leads.sort((a, b) => a.sortKey - b.sortKey);
    const total = leads.length;
    for (let idx = 0; idx < total; idx += 1) {
      const lead = leads[idx];
      if (lead === undefined) {
        continue;
      }
      const frac = total === 1 ? 0.5 : round4(minFrac + (idx / (total - 1)) * spanFrac);
      const leadKey = `${lead.edgeId}:${lead.isSource ? "src" : "tgt"}`;
      fractions.set(leadKey, frac);
    }
  }
  return fractions;
};

const buildDirectHorizontalRoute = (
  edge: PlannedGridEdge,
  src: PositionedBoxRect,
  tgt: PositionedBoxRect,
  slotFrac: number,
): RoutedGridEdge => {
  const topOverlap = Math.max(src.y, tgt.y);
  const sharedHeight = Math.min(src.height, tgt.height);
  const sharedY = round2(topOverlap + sharedHeight * slotFrac);
  const isSameHeight = src.height === tgt.height;
  const exitY = isSameHeight ? slotFrac : round4((sharedY - src.y) / src.height);
  const entryY = isSameHeight ? slotFrac : round4((sharedY - tgt.y) / tgt.height);
  const exitX = edge.isGoingRight ? 1 : 0;
  const entryX = edge.isGoingRight ? 0 : 1;
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    exitX,
    exitY,
    entryX,
    entryY,
    waypoints: [],
  };
};

const buildSingleRoutedEdge = (
  edge: PlannedGridEdge,
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
  fractions: ReadonlyMap<string, number>,
): RoutedGridEdge | null => {
  const src = geometry.boxesById.get(edge.from);
  const tgt = geometry.boxesById.get(edge.to);
  if (src === undefined || tgt === undefined) {
    return null;
  }

  const srcFrac = fractions.get(`${edge.id}:src`) ?? 0.5;
  const tgtFrac = fractions.get(`${edge.id}:tgt`) ?? 0.5;

  if (edge.routeKind === "direct-horizontal") {
    return buildDirectHorizontalRoute(edge, src, tgt, srcFrac);
  }

  const exitX = srcFrac;
  const entryX = tgtFrac;
  const startX = round2(src.x + exitX * src.width);
  const endX = round2(tgt.x + entryX * tgt.width);

  if (edge.routeKind === "row-bypass") {
    const bypassTop = geometry.rowBypassTops[edge.rowBypassIndex] ?? src.y + src.height;
    const trackY = round2(
      bypassTop + TRACK_EDGE_INSET + edge.rowBypassTrackIndex * ROW_BYPASS_STEP,
    );
    return {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      exitX,
      exitY: 1,
      entryX,
      entryY: 1,
      waypoints: [
        { x: startX, y: trackY },
        { x: endX, y: trackY },
      ],
    };
  }

  const exitY = edge.isGoingDown ? 1 : 0;
  const entryY = edge.isGoingDown ? 0 : 1;

  if (edge.routeKind === "adjacent-corridor") {
    const corridor = geometry.corridors[edge.departCorridorIndex];
    const count = plan.corridorTrackCounts[edge.departCorridorIndex] ?? 1;
    const trackY =
      corridor !== undefined
        ? computeTrackPosition(corridor.topY, corridor.bottomY, edge.departTrackIndex, count)
        : round2((src.y + src.height + tgt.y) / 2);
    return {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      exitX,
      exitY,
      entryX,
      entryY,
      waypoints: [
        { x: startX, y: trackY },
        { x: endX, y: trackY },
      ],
    };
  }

  const departCorridor = geometry.corridors[edge.departCorridorIndex];
  const arriveCorridor = geometry.corridors[edge.arriveCorridorIndex];
  const departCount = plan.corridorTrackCounts[edge.departCorridorIndex] ?? 1;
  const arriveCount = plan.corridorTrackCounts[edge.arriveCorridorIndex] ?? 1;
  const departY =
    departCorridor !== undefined
      ? computeTrackPosition(
          departCorridor.topY,
          departCorridor.bottomY,
          edge.departTrackIndex,
          departCount,
        )
      : round2(src.y + src.height + 20);
  const arriveY =
    arriveCorridor !== undefined
      ? computeTrackPosition(
          arriveCorridor.topY,
          arriveCorridor.bottomY,
          edge.arriveTrackIndex,
          arriveCount,
        )
      : round2(tgt.y - 20);
  const alleyX = computeAlleyTrackX(edge, plan, geometry);

  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    exitX,
    exitY,
    entryX,
    entryY,
    waypoints: [
      { x: startX, y: departY },
      { x: alleyX, y: departY },
      { x: alleyX, y: arriveY },
      { x: endX, y: arriveY },
    ],
  };
};

const routeGridEdges = (
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
): readonly RoutedGridEdge[] => {
  const faceGroups = new Map<string, PortLeadEntry[]>();

  for (const edge of plan.plannedEdges) {
    const src = geometry.boxesById.get(edge.from);
    const tgt = geometry.boxesById.get(edge.to);
    if (src === undefined || tgt === undefined) {
      continue;
    }
    const { exitFace, entryFace } = resolveEdgeFaces(edge);
    const srcCenterX = src.x + src.width / 2;
    const tgtCenterX = tgt.x + tgt.width / 2;
    const isAlley = edge.routeKind === "alley-manhattan";
    const alleyX = isAlley ? computeAlleyTrackX(edge, plan, geometry) : tgtCenterX;
    const srcSortKey = isAlley ? alleyX : tgtCenterX;
    const tgtSortKey = isAlley ? alleyX : srcCenterX;

    registerFaceLead(faceGroups, edge.from, exitFace, {
      edgeId: edge.id,
      isSource: true,
      sortKey: srcSortKey,
    });
    registerFaceLead(faceGroups, edge.to, entryFace, {
      edgeId: edge.id,
      isSource: false,
      sortKey: tgtSortKey,
    });
  }

  const fractions = assignSpreadFractions(faceGroups);
  const routed: RoutedGridEdge[] = [];
  for (const edge of plan.plannedEdges) {
    const built = buildSingleRoutedEdge(edge, plan, geometry, fractions);
    if (built !== null) {
      routed.push(built);
    }
  }
  return routed;
};

const buildPortStyleSuffix = (edge: RoutedGridEdge): string => {
  return `exitX=${edge.exitX};exitY=${edge.exitY};exitDx=0;exitDy=0;entryX=${edge.entryX};entryY=${edge.entryY};entryDx=0;entryDy=0;jumpStyle=arc;jumpSize=6;`;
};

const renderEdgeGeometryLines = (
  waypoints: readonly EdgeWaypoint[],
  indent: string,
): readonly string[] => {
  if (waypoints.length === 0) {
    return [`${indent}<mxGeometry relative="1" as="geometry" />`];
  }
  const pointLines = waypoints.map(
    (point) => `${indent}    <mxPoint x="${point.x}" y="${point.y}" />`,
  );
  return [
    `${indent}<mxGeometry relative="1" as="geometry">`,
    `${indent}  <Array as="points">`,
    ...pointLines,
    `${indent}  </Array>`,
    `${indent}</mxGeometry>`,
  ];
};

const computeGridColumns = (
  options: GridColumnLayoutOptions,
  alleyTrackCounts: readonly number[],
): GridColumnLayoutResult => {
  const colRelX: number[] = [];
  const alleyBounds: AlleyBounds[] = [];
  let cursorRelX = 0;

  for (let col = 0; col < options.maxCols; col += 1) {
    const base = col === 0 ? options.outerPad : options.baseAlley;
    const width = Math.max(base, 24 + (alleyTrackCounts[col] ?? 0) * 8);
    alleyBounds.push({
      leftX: options.originX + cursorRelX,
      rightX: options.originX + cursorRelX + width,
    });
    cursorRelX += width;
    colRelX.push(cursorRelX);
    cursorRelX += options.cellWidth;
  }

  const rightPad = Math.max(options.outerPad, 24 + (alleyTrackCounts[options.maxCols] ?? 0) * 8);
  alleyBounds.push({
    leftX: options.originX + cursorRelX,
    rightX: options.originX + cursorRelX + rightPad,
  });
  return { colRelX, alleyBounds, totalWidth: cursorRelX + rightPad };
};

const computeGridRows = (
  options: GridRowLayoutOptions,
  corridorTrackCounts: readonly number[],
  rowBypassTrackCounts: readonly number[],
): GridRowLayoutResult => {
  const rowY: number[] = [];
  const corridors: CorridorBounds[] = new Array<CorridorBounds>(options.totalRows + 1);
  const rowBypassTops: number[] = new Array<number>(options.totalRows).fill(0);
  corridors[0] = { topY: Math.max(8, options.originY - 28), bottomY: options.originY - 4 };
  let cursorY = options.originY;

  for (let row = 0; row < options.totalRows; row += 1) {
    rowY.push(cursorY);
    const rowBottom = cursorY + (options.rowHeights[row] ?? 100);
    rowBypassTops[row] = rowBottom;
    const bypassCount = rowBypassTrackCounts[row] ?? 0;
    const bypassExtra = bypassCount > 0 ? 16 + bypassCount * 8 : 0;
    const corridorGap = Math.max(
      options.baseCorridor,
      28 + (corridorTrackCounts[row + 1] ?? 0) * 9,
    );
    corridors[row + 1] = {
      topY: rowBottom + bypassExtra + 4,
      bottomY: rowBottom + bypassExtra + corridorGap - 4,
    };
    cursorY = rowBottom + bypassExtra + corridorGap;
  }

  return { rowY, corridors, rowBypassTops, totalHeight: cursorY + 40 };
};

class OrthogonalEdgeRouterService {
  public planGridCorridors(
    placements: readonly GridNodePlacement[],
    edges: readonly GridEdgeInput[],
    maxCols: number,
    totalGlobalRows: number,
  ): GridRoutingPlan {
    return planGridCorridors(placements, edges, maxCols, totalGlobalRows);
  }

  public routeGridEdges(
    plan: GridRoutingPlan,
    geometry: GridGeometryContext,
  ): readonly RoutedGridEdge[] {
    return routeGridEdges(plan, geometry);
  }

  public computeGridColumns(
    options: GridColumnLayoutOptions,
    alleyTrackCounts: readonly number[],
  ): GridColumnLayoutResult {
    return computeGridColumns(options, alleyTrackCounts);
  }

  public computeGridRows(
    options: GridRowLayoutOptions,
    corridorTrackCounts: readonly number[],
    rowBypassTrackCounts: readonly number[],
  ): GridRowLayoutResult {
    return computeGridRows(options, corridorTrackCounts, rowBypassTrackCounts);
  }

  public buildPortStyleSuffix(edge: RoutedGridEdge): string {
    return buildPortStyleSuffix(edge);
  }

  public renderEdgeGeometryLines(
    waypoints: readonly EdgeWaypoint[],
    indent: string,
  ): readonly string[] {
    return renderEdgeGeometryLines(waypoints, indent);
  }
}

export const orthogonalEdgeRouterService = new OrthogonalEdgeRouterService();
