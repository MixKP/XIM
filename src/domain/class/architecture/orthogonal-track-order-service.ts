import type {
  EdgeWaypoint,
  GridGeometryContext,
  GridRoutingPlan,
  PlannedGridEdge,
  PositionedBoxRect,
  RoutedGridEdge,
} from "../../model/diagram-layout.js";
import { umlEdgeOverlapAuditService } from "./uml-edge-overlap-audit-service.js";

type RouteBuilder = (plannedEdges: readonly PlannedGridEdge[]) => readonly RoutedGridEdge[];
type BoxFace = "top" | "bottom" | "left" | "right";
type FaceResolver = (edge: PlannedGridEdge) => {
  readonly exitFace: BoxFace;
  readonly entryFace: BoxFace;
};
type AlleyXResolver = (
  edge: PlannedGridEdge,
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
) => number;

interface PortLeadEntry {
  readonly edgeId: string;
  readonly isSource: boolean;
  readonly sortKey: number;
}

const MAX_TRACK_GROUP_SIZE = 24;
const MAX_SWAP_PASSES = 4;
const BOTTOM_SINGLE_FRACTION = 0.46;
const BOTTOM_MIN_FRACTION = 0.15;
const TOP_SINGLE_FRACTION = 0.54;
const TOP_MIN_FRACTION = 0.25;
const VERTICAL_SPAN_FRACTION = 0.6;
const HORIZONTAL_MIN_FRACTION = 0.28;
const HORIZONTAL_SPAN_FRACTION = 0.44;

const round4 = (value: number): number => {
  return Math.round(value * 10000) / 10000;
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

const resolveFaceFractionConfig = (
  groupKey: string,
): { readonly single: number; readonly min: number; readonly span: number } => {
  if (groupKey.endsWith(":left") || groupKey.endsWith(":right")) {
    return { single: 0.5, min: HORIZONTAL_MIN_FRACTION, span: HORIZONTAL_SPAN_FRACTION };
  }
  if (groupKey.endsWith(":bottom")) {
    return {
      single: BOTTOM_SINGLE_FRACTION,
      min: BOTTOM_MIN_FRACTION,
      span: VERTICAL_SPAN_FRACTION,
    };
  }
  return { single: TOP_SINGLE_FRACTION, min: TOP_MIN_FRACTION, span: VERTICAL_SPAN_FRACTION };
};

const resolveLeadSortKey = (
  edge: PlannedGridEdge,
  isSideEdge: boolean,
  alleyX: number,
  otherCenterX: number,
  otherCenterY: number,
): number => {
  if (isSideEdge) {
    return otherCenterY;
  }
  if (edge.routeKind === "alley-manhattan") {
    return alleyX;
  }
  if (edge.routeKind === "row-bypass") {
    return otherCenterX + (edge.isGoingRight ? 0.5 : -0.5);
  }
  return otherCenterX;
};

const computePortLeadFractions = (
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
  resolveEdgeFaces: FaceResolver,
  computeAlleyTrackX: AlleyXResolver,
): ReadonlyMap<string, number> => {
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
        edge,
        isSideEdge,
        alleyX,
        tgt.x + tgt.width / 2,
        tgt.y + tgt.height / 2,
      ),
    });
    registerFaceLead(faceGroups, edge.to, entryFace, {
      edgeId: edge.id,
      isSource: false,
      sortKey: resolveLeadSortKey(
        edge,
        isSideEdge,
        alleyX,
        src.x + src.width / 2,
        src.y + src.height / 2,
      ),
    });
  }

  const fractions = new Map<string, number>();
  for (const [groupKey, leads] of faceGroups.entries()) {
    const { single, min: minFrac, span: spanFrac } = resolveFaceFractionConfig(groupKey);
    leads.sort((a, b) =>
      a.sortKey !== b.sortKey ? a.sortKey - b.sortKey : a.edgeId.localeCompare(b.edgeId),
    );
    const total = leads.length;
    for (let idx = 0; idx < total; idx += 1) {
      const lead = leads[idx];
      if (lead === undefined) {
        continue;
      }
      const frac = total === 1 ? single : round4(minFrac + (idx / (total - 1)) * spanFrac);
      fractions.set(`${lead.edgeId}:${lead.isSource ? "src" : "tgt"}`, frac);
    }
  }
  return fractions;
};

const toRoutedPolyline = (
  edge: RoutedGridEdge,
  boxesById: ReadonlyMap<string, PositionedBoxRect>,
): readonly EdgeWaypoint[] => {
  const src = boxesById.get(edge.from);
  const tgt = boxesById.get(edge.to);
  if (src === undefined || tgt === undefined) {
    return [];
  }
  const start: EdgeWaypoint = {
    x: src.x + edge.exitX * src.width,
    y: src.y + edge.exitY * src.height,
  };
  const end: EdgeWaypoint = {
    x: tgt.x + edge.entryX * tgt.width,
    y: tgt.y + edge.entryY * tgt.height,
  };
  return [start, ...edge.waypoints, end];
};

const evaluateCandidate = (
  plannedEdges: readonly PlannedGridEdge[],
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): { readonly routed: readonly RoutedGridEdge[]; readonly score: number } => {
  const routed = buildRoutes(plannedEdges);
  const polylines = routed.map((edge) => toRoutedPolyline(edge, geometry.boxesById));
  return {
    routed,
    score: umlEdgeOverlapAuditService.scorePolylineSetConflicts(polylines),
  };
};

const groupEdgeIndicesByAlley = (
  edges: readonly PlannedGridEdge[],
): ReadonlyMap<number, readonly number[]> => {
  const membersByAlley = new Map<number, number[]>();
  for (let idx = 0; idx < edges.length; idx += 1) {
    const edge = edges[idx];
    if (edge === undefined || edge.alleyIndex < 0) {
      continue;
    }
    const bucket = membersByAlley.get(edge.alleyIndex) ?? [];
    bucket.push(idx);
    membersByAlley.set(edge.alleyIndex, bucket);
  }
  return membersByAlley;
};

const isStepRightToLeftUpAlley = (
  memberIndices: readonly number[],
  edges: readonly PlannedGridEdge[],
): boolean => {
  return memberIndices.every((idx) => {
    const edge = edges[idx];
    return (
      edge !== undefined &&
      edge.routeKind === "adjacent-column-step" &&
      !edge.isGoingRight &&
      !edge.isGoingDown
    );
  });
};

const buildAnalyticalAlleyOrder = (
  plannedEdges: readonly PlannedGridEdge[],
  geometry: GridGeometryContext,
): PlannedGridEdge[] => {
  const nextEdges = plannedEdges.map((edge) => ({ ...edge }));
  const membersByAlley = groupEdgeIndicesByAlley(nextEdges);

  for (const memberIndices of membersByAlley.values()) {
    if (memberIndices.length < 2 || !isStepRightToLeftUpAlley(memberIndices, nextEdges)) {
      continue;
    }
    const sorted = [...memberIndices].sort((leftIdx, rightIdx) => {
      const leftEdge = nextEdges[leftIdx];
      const rightEdge = nextEdges[rightIdx];
      const leftY = leftEdge !== undefined ? (geometry.boxesById.get(leftEdge.from)?.y ?? 0) : 0;
      const rightY = rightEdge !== undefined ? (geometry.boxesById.get(rightEdge.from)?.y ?? 0) : 0;
      return rightY - leftY;
    });
    for (let trackIdx = 0; trackIdx < sorted.length; trackIdx += 1) {
      const edgeIndex = sorted[trackIdx];
      if (edgeIndex === undefined) {
        continue;
      }
      const target = nextEdges[edgeIndex];
      if (target !== undefined) {
        nextEdges[edgeIndex] = { ...target, alleyTrackIndex: trackIdx };
      }
    }
  }

  return nextEdges;
};

const swapAlleyTrackPair = (
  edges: readonly PlannedGridEdge[],
  indexA: number,
  indexB: number,
): PlannedGridEdge[] => {
  const edgeA = edges[indexA];
  const edgeB = edges[indexB];
  if (edgeA === undefined || edgeB === undefined) {
    return [...edges];
  }
  const cloned = [...edges];
  cloned[indexA] = { ...edgeA, alleyTrackIndex: edgeB.alleyTrackIndex };
  cloned[indexB] = { ...edgeB, alleyTrackIndex: edgeA.alleyTrackIndex };
  return cloned;
};

const swapCorridorTrackSlots = (
  edges: readonly PlannedGridEdge[],
  corridorIdx: number,
  slotA: number,
  slotB: number,
): PlannedGridEdge[] => {
  return edges.map((edge) => {
    let departTrackIndex = edge.departTrackIndex;
    let arriveTrackIndex = edge.arriveTrackIndex;
    let didChange = false;

    if (edge.departCorridorIndex === corridorIdx) {
      if (departTrackIndex === slotA) {
        departTrackIndex = slotB;
        didChange = true;
      } else if (departTrackIndex === slotB) {
        departTrackIndex = slotA;
        didChange = true;
      }
    }
    if (edge.arriveCorridorIndex === corridorIdx) {
      if (arriveTrackIndex === slotA) {
        arriveTrackIndex = slotB;
        didChange = true;
      } else if (arriveTrackIndex === slotB) {
        arriveTrackIndex = slotA;
        didChange = true;
      }
    }
    return didChange ? { ...edge, departTrackIndex, arriveTrackIndex } : edge;
  });
};

interface SwapPassState {
  readonly edges: PlannedGridEdge[];
  readonly routed: readonly RoutedGridEdge[];
  readonly score: number;
  readonly didImprove: boolean;
}

const evaluateAlleyPairSwap = (
  swapped: PlannedGridEdge[],
  state: SwapPassState,
  corridorTrackCounts: readonly number[],
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): SwapPassState => {
  const evaluated = evaluateCandidate(swapped, geometry, buildRoutes);
  if (evaluated.score < state.score) {
    return {
      edges: swapped,
      routed: evaluated.routed,
      score: evaluated.score,
      didImprove: true,
    };
  }
  if (evaluated.score > state.score + 1) {
    return state;
  }
  const joint = runCorridorSwapPass(
    swapped,
    evaluated.score,
    corridorTrackCounts,
    geometry,
    buildRoutes,
  );
  return joint.score < state.score ? { ...joint, didImprove: true } : state;
};

const tryAlleyMemberSwaps = (
  members: readonly number[],
  initial: SwapPassState,
  corridorTrackCounts: readonly number[],
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): SwapPassState => {
  let state = initial;
  for (let i = 0; i < members.length && state.score > 0; i += 1) {
    for (let j = i + 1; j < members.length && state.score > 0; j += 1) {
      const idxA = members[i];
      const idxB = members[j];
      if (idxA !== undefined && idxB !== undefined) {
        const swapped = swapAlleyTrackPair(state.edges, idxA, idxB);
        state = evaluateAlleyPairSwap(swapped, state, corridorTrackCounts, geometry, buildRoutes);
      }
    }
  }
  return state;
};

const runAlleySwapPass = (
  currentEdges: PlannedGridEdge[],
  currentScore: number,
  corridorTrackCounts: readonly number[],
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): SwapPassState => {
  const membersByAlley = groupEdgeIndicesByAlley(currentEdges);
  let state: SwapPassState = {
    edges: currentEdges,
    routed: buildRoutes(currentEdges),
    score: currentScore,
    didImprove: false,
  };

  for (const members of membersByAlley.values()) {
    if (members.length < 2 || members.length > MAX_TRACK_GROUP_SIZE || state.score === 0) {
      continue;
    }
    state = tryAlleyMemberSwaps(members, state, corridorTrackCounts, geometry, buildRoutes);
  }
  return state;
};

const tryCorridorSlotSwaps = (
  corridorIdx: number,
  slotCount: number,
  initial: SwapPassState,
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): SwapPassState => {
  let state = initial;
  for (let slotA = 0; slotA < slotCount && state.score > 0; slotA += 1) {
    for (let slotB = slotA + 1; slotB < slotCount && state.score > 0; slotB += 1) {
      const swapped = swapCorridorTrackSlots(state.edges, corridorIdx, slotA, slotB);
      const evaluated = evaluateCandidate(swapped, geometry, buildRoutes);
      if (evaluated.score < state.score) {
        state = {
          edges: swapped,
          routed: evaluated.routed,
          score: evaluated.score,
          didImprove: true,
        };
      }
    }
  }
  return state;
};

const runCorridorSwapPass = (
  currentEdges: PlannedGridEdge[],
  currentScore: number,
  corridorTrackCounts: readonly number[],
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): SwapPassState => {
  let state: SwapPassState = {
    edges: currentEdges,
    routed: buildRoutes(currentEdges),
    score: currentScore,
    didImprove: false,
  };

  for (
    let corridorIdx = 0;
    corridorIdx < corridorTrackCounts.length && state.score > 0;
    corridorIdx += 1
  ) {
    const slotCount = corridorTrackCounts[corridorIdx] ?? 0;
    if (slotCount < 2 || slotCount > MAX_TRACK_GROUP_SIZE) {
      continue;
    }
    state = tryCorridorSlotSwaps(corridorIdx, slotCount, state, geometry, buildRoutes);
  }
  return state;
};

const optimizeAndRouteEdges = (
  plan: GridRoutingPlan,
  geometry: GridGeometryContext,
  buildRoutes: RouteBuilder,
): readonly RoutedGridEdge[] => {
  if (plan.plannedEdges.length < 2) {
    return buildRoutes(plan.plannedEdges);
  }

  let bestEdges = buildAnalyticalAlleyOrder(plan.plannedEdges, geometry);
  let bestEval = evaluateCandidate(bestEdges, geometry, buildRoutes);
  const originalEval = evaluateCandidate(plan.plannedEdges, geometry, buildRoutes);
  if (originalEval.score < bestEval.score) {
    bestEdges = [...plan.plannedEdges];
    bestEval = originalEval;
  }

  for (let pass = 0; pass < MAX_SWAP_PASSES && bestEval.score > 0; pass += 1) {
    const alleyStep = runAlleySwapPass(
      bestEdges,
      bestEval.score,
      plan.corridorTrackCounts,
      geometry,
      buildRoutes,
    );
    bestEdges = alleyStep.edges;
    bestEval = { routed: alleyStep.routed, score: alleyStep.score };
    if (bestEval.score === 0) {
      break;
    }
    const corridorStep = runCorridorSwapPass(
      bestEdges,
      bestEval.score,
      plan.corridorTrackCounts,
      geometry,
      buildRoutes,
    );
    bestEdges = corridorStep.edges;
    bestEval = { routed: corridorStep.routed, score: corridorStep.score };
    if (!alleyStep.didImprove && !corridorStep.didImprove) {
      break;
    }
  }

  return bestEval.routed;
};

class OrthogonalTrackOrderService {
  public computePortLeadFractions(
    plan: GridRoutingPlan,
    geometry: GridGeometryContext,
    resolveEdgeFaces: FaceResolver,
    computeAlleyTrackX: AlleyXResolver,
  ): ReadonlyMap<string, number> {
    return computePortLeadFractions(plan, geometry, resolveEdgeFaces, computeAlleyTrackX);
  }

  public optimizeAndRouteEdges(
    plan: GridRoutingPlan,
    geometry: GridGeometryContext,
    buildRoutes: RouteBuilder,
  ): readonly RoutedGridEdge[] {
    return optimizeAndRouteEdges(plan, geometry, buildRoutes);
  }
}

export const orthogonalTrackOrderService = new OrthogonalTrackOrderService();
