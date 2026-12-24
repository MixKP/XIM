export type GridEdgeRouteKind =
  | "direct-horizontal"
  | "adjacent-column-step"
  | "row-bypass"
  | "adjacent-corridor"
  | "alley-manhattan";

export interface GridNodePlacement {
  readonly id: string;
  readonly globalRow: number;
  readonly col: number;
  readonly width: number;
  readonly height: number;
}

export interface GridEdgeInput {
  readonly id: string;
  readonly from: string;
  readonly to: string;
}

export interface PlannedGridEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly routeKind: GridEdgeRouteKind;
  readonly isGoingDown: boolean;
  readonly isGoingRight: boolean;
  readonly alleyIndex: number;
  readonly alleyTrackIndex: number;
  readonly departCorridorIndex: number;
  readonly departTrackIndex: number;
  readonly arriveCorridorIndex: number;
  readonly arriveTrackIndex: number;
  readonly rowBypassIndex: number;
  readonly rowBypassTrackIndex: number;
}

export interface GridRoutingPlan {
  readonly alleyTrackCounts: readonly number[];
  readonly corridorTrackCounts: readonly number[];
  readonly rowBypassTrackCounts: readonly number[];
  readonly plannedEdges: readonly PlannedGridEdge[];
}

export interface PositionedBoxRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly globalRow: number;
  readonly col: number;
}

export interface CorridorBounds {
  readonly topY: number;
  readonly bottomY: number;
}

export interface AlleyBounds {
  readonly leftX: number;
  readonly rightX: number;
}

export interface GridGeometryContext {
  readonly boxesById: ReadonlyMap<string, PositionedBoxRect>;
  readonly alleyBounds: readonly AlleyBounds[];
  readonly corridors: readonly CorridorBounds[];
  readonly rowBypassTops: readonly number[];
}

export interface EdgeWaypoint {
  readonly x: number;
  readonly y: number;
}

export interface RoutedGridEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly exitX: number;
  readonly exitY: number;
  readonly entryX: number;
  readonly entryY: number;
  readonly waypoints: readonly EdgeWaypoint[];
}

export interface GridColumnLayoutOptions {
  readonly maxCols: number;
  readonly cellWidth: number;
  readonly outerPad: number;
  readonly baseAlley: number;
  readonly originX: number;
}

export interface GridColumnLayoutResult {
  readonly colRelX: readonly number[];
  readonly alleyBounds: readonly AlleyBounds[];
  readonly totalWidth: number;
}

export interface GridRowLayoutOptions {
  readonly totalRows: number;
  readonly rowHeights: readonly number[];
  readonly originY: number;
  readonly baseCorridor: number;
}

export interface GridRowLayoutResult {
  readonly rowY: readonly number[];
  readonly corridors: readonly CorridorBounds[];
  readonly rowBypassTops: readonly number[];
  readonly totalHeight: number;
}
