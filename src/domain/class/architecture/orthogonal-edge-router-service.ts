import type {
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
} from "../../model/diagram-layout.js";
import { umlClassLayoutService } from "./uml-class-layout-service.js";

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

const createPlannedEdge = (
  edge: GridEdgeInput,
  overrides: Partial<Omit<PlannedGridEdge, "id" | "from" | "to">> & {
    readonly routeKind: PlannedGridEdge["routeKind"];
  },
): PlannedGridEdge => {
  return {
    id: edge.id,
    from: edge.from,
    to: edge.to,
    routeKind: overrides.routeKind,
    isGoingDown: overrides.isGoingDown ?? false,
    isGoingRight: overrides.isGoingRight ?? true,
    alleyIndex: overrides.alleyIndex ?? -1,
    alleyTrackIndex: overrides.alleyTrackIndex ?? 0,
    departCorridorIndex: overrides.departCorridorIndex ?? -1,
    departTrackIndex: overrides.departTrackIndex ?? 0,
    arriveCorridorIndex: overrides.arriveCorridorIndex ?? -1,
    arriveTrackIndex: overrides.arriveTrackIndex ?? 0,
    rowBypassIndex: overrides.rowBypassIndex ?? -1,
    rowBypassTrackIndex: overrides.rowBypassTrackIndex ?? 0,
  };
};

const buildOccupiedRowMap = (
  placements: readonly GridNodePlacement[],
): ReadonlyMap<number, ReadonlySet<number>> => {
  const occupiedByRow = new Map<number, Set<number>>();
  for (const item of placements) {
    const rowCols = occupiedByRow.get(item.globalRow) ?? new Set<number>();
    rowCols.add(item.col);
    occupiedByRow.set(item.globalRow, rowCols);
  }
  return occupiedByRow;
};

const planGridCorridors = (
  placements: readonly GridNodePlacement[],
  edges: readonly GridEdgeInput[],
  maxCols: number,
  totalGlobalRows: number,
  preferHorizontalFlow = false,
): GridRoutingPlan => {
  const placementById = new Map(placements.map((item) => [item.id, item]));
  const occupiedByRow = buildOccupiedRowMap(placements);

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
    const colDiff = Math.abs(tgt.col - src.col);
    const isGoingDown = rowDiff > 0;
    const isGoingRight = tgt.col >= src.col;

    if (rowDiff === 0) {
      const isBlocked = hasOccupiedColumnBetween(src.globalRow, src.col, tgt.col, occupiedByRow);
      if (!isBlocked) {
        plannedEdges.push(
          createPlannedEdge(edge, { routeKind: "direct-horizontal", isGoingRight }),
        );
        continue;
      }
      const bypassTrackIndex = rowBypassTrackCounts[src.globalRow] ?? 0;
      rowBypassTrackCounts[src.globalRow] = bypassTrackIndex + 1;
      plannedEdges.push(
        createPlannedEdge(edge, {
          routeKind: "row-bypass",
          isGoingRight,
          rowBypassIndex: src.globalRow,
          rowBypassTrackIndex: bypassTrackIndex,
        }),
      );
      continue;
    }

    if (preferHorizontalFlow && colDiff === 1) {
      const alleyIdx = Math.max(src.col, tgt.col);
      const alleyTrackIdx = alleyTrackCounts[alleyIdx] ?? 0;
      alleyTrackCounts[alleyIdx] = alleyTrackIdx + 1;
      plannedEdges.push(
        createPlannedEdge(edge, {
          routeKind: "adjacent-column-step",
          isGoingDown,
          isGoingRight,
          alleyIndex: alleyIdx,
          alleyTrackIndex: alleyTrackIdx,
        }),
      );
      continue;
    }

    if (Math.abs(rowDiff) === 1) {
      const corridorIdx = Math.max(src.globalRow, tgt.globalRow);
      const trackIdx = corridorTrackCounts[corridorIdx] ?? 0;
      corridorTrackCounts[corridorIdx] = trackIdx + 1;
      plannedEdges.push(
        createPlannedEdge(edge, {
          routeKind: "adjacent-corridor",
          isGoingDown,
          isGoingRight,
          departCorridorIndex: corridorIdx,
          departTrackIndex: trackIdx,
          arriveCorridorIndex: corridorIdx,
          arriveTrackIndex: trackIdx,
        }),
      );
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

    plannedEdges.push(
      createPlannedEdge(edge, {
        routeKind: "alley-manhattan",
        isGoingDown,
        isGoingRight,
        alleyIndex: alleyIdx,
        alleyTrackIndex: alleyTrackIdx,
        departCorridorIndex: departCorridorIdx,
        departTrackIndex: departTrackIdx,
        arriveCorridorIndex: arriveCorridorIdx,
        arriveTrackIndex: arriveTrackIdx,
      }),
    );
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
  if (edge.routeKind === "direct-horizontal" || edge.routeKind === "adjacent-column-step") {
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

  if (edge.routeKind === "adjacent-column-step") {
    const exitX = edge.isGoingRight ? 1 : 0;
    const entryX = edge.isGoingRight ? 0 : 1;
    const startY = round2(src.y + srcFrac * src.height);
    const endY = round2(tgt.y + tgtFrac * tgt.height);
    const alleyX = computeAlleyTrackX(edge, plan, geometry);
    return {
      id: edge.id,
      from: edge.from,
      to: edge.to,
      exitX,
      exitY: srcFrac,
      entryX,
      entryY: tgtFrac,
      waypoints: [
        { x: alleyX, y: startY },
        { x: alleyX, y: endY },
      ],
    };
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

const resolveLeadSortKey = (
  isSideEdge: boolean,
  isAlley: boolean,
  alleyX: number,
  otherCenterX: number,
  otherCenterY: number,
): number => {
  if (isSideEdge) {
    return otherCenterY;
  }
  return isAlley ? alleyX : otherCenterX;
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
    const isSideEdge =
      edge.routeKind === "direct-horizontal" || edge.routeKind === "adjacent-column-step";
    const isAlley = edge.routeKind === "alley-manhattan";
    const alleyX = isAlley ? computeAlleyTrackX(edge, plan, geometry) : tgt.x + tgt.width / 2;

    registerFaceLead(faceGroups, edge.from, exitFace, {
      edgeId: edge.id,
      isSource: true,
      sortKey: resolveLeadSortKey(
        isSideEdge,
        isAlley,
        alleyX,
        tgt.x + tgt.width / 2,
        tgt.y + tgt.height / 2,
      ),
    });
    registerFaceLead(faceGroups, edge.to, entryFace, {
      edgeId: edge.id,
      isSource: false,
      sortKey: resolveLeadSortKey(
        isSideEdge,
        isAlley,
        alleyX,
        src.x + src.width / 2,
        src.y + src.height / 2,
      ),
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

class OrthogonalEdgeRouterService {
  public planGridCorridors(
    placements: readonly GridNodePlacement[],
    edges: readonly GridEdgeInput[],
    maxCols: number,
    totalGlobalRows: number,
    preferHorizontalFlow = false,
  ): GridRoutingPlan {
    return planGridCorridors(placements, edges, maxCols, totalGlobalRows, preferHorizontalFlow);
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
    return umlClassLayoutService.computeGridColumns(options, alleyTrackCounts);
  }

  public computeGridRows(
    options: GridRowLayoutOptions,
    corridorTrackCounts: readonly number[],
    rowBypassTrackCounts: readonly number[],
  ): GridRowLayoutResult {
    return umlClassLayoutService.computeGridRows(
      options,
      corridorTrackCounts,
      rowBypassTrackCounts,
    );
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
