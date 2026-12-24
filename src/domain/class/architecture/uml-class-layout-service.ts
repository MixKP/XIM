import type {
  AlleyBounds,
  CorridorBounds,
  GridColumnLayoutOptions,
  GridColumnLayoutResult,
  GridRowLayoutOptions,
  GridRowLayoutResult,
} from "../../model/diagram-layout.js";
import type {
  UmlClassDiagramPageSpec,
  UmlClassNodeSpec,
  UmlClassRelationSpec,
  UmlClassStereotype,
} from "../../model/uml-diagram.js";

const CLASS_LINE_HEIGHT = 18;
const CLASS_DIVIDER_HEIGHT = 8;

interface PlacedUmlClass {
  readonly cls: UmlClassNodeSpec;
  readonly globalRow: number;
  readonly col: number;
}

const computeClassDimensions = (
  cls: UmlClassNodeSpec,
): {
  readonly stereotype: UmlClassStereotype;
  readonly headerH: number;
  readonly attrH: number;
  readonly methodH: number;
  readonly totalH: number;
} => {
  const stereotype = cls.stereotype ?? "class";
  const headerH = stereotype === "class" ? 32 : 44;
  const attrH = Math.max(24, (cls.attributes?.length ?? 0) * CLASS_LINE_HEIGHT + 10);
  const methodH = Math.max(24, (cls.methods?.length ?? 0) * CLASS_LINE_HEIGHT + 10);
  return {
    stereotype,
    headerH,
    attrH,
    methodH,
    totalH: headerH + attrH + CLASS_DIVIDER_HEIGHT + methodH,
  };
};

const buildUndirectedAdjacency = (
  classes: readonly UmlClassNodeSpec[],
  relations: readonly UmlClassRelationSpec[],
): ReadonlyMap<string, ReadonlySet<string>> => {
  const validIds = new Set(classes.map((cls) => cls.id));
  const adj = new Map<string, Set<string>>();
  for (const cls of classes) {
    adj.set(cls.id, new Set<string>());
  }
  for (const rel of relations) {
    if (!validIds.has(rel.from) || !validIds.has(rel.to) || rel.from === rel.to) {
      continue;
    }
    adj.get(rel.from)?.add(rel.to);
    adj.get(rel.to)?.add(rel.from);
  }
  return adj;
};

const extractConnectedComponents = (
  classes: readonly UmlClassNodeSpec[],
  adj: ReadonlyMap<string, ReadonlySet<string>>,
): readonly (readonly string[])[] => {
  const visited = new Set<string>();
  const components: string[][] = [];
  for (const cls of classes) {
    if (visited.has(cls.id)) {
      continue;
    }
    const queue: string[] = [cls.id];
    const component: string[] = [];
    visited.add(cls.id);
    while (queue.length > 0) {
      const current = queue.shift();
      if (current === undefined) {
        continue;
      }
      component.push(current);
      for (const neighbor of adj.get(current) ?? []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    components.push(component);
  }
  return components;
};

const resolveRoleColumn = (
  id: string,
  classById: ReadonlyMap<string, UmlClassNodeSpec>,
  inheritanceTargets: ReadonlySet<string>,
  inheritanceSources: ReadonlySet<string>,
  maxCols: number,
): number => {
  const stereo = classById.get(id)?.stereotype;
  if (stereo === "service" && !inheritanceTargets.has(id) && !inheritanceSources.has(id)) {
    return Math.min(2, maxCols - 1);
  }
  if (
    inheritanceTargets.has(id) ||
    stereo === "interface" ||
    stereo === "abstract" ||
    stereo === "enum" ||
    stereo === "value-object"
  ) {
    return 0;
  }
  return Math.min(1, maxCols - 1);
};

const assignLeftToRightRoleColumns = (
  componentIds: readonly string[],
  classById: ReadonlyMap<string, UmlClassNodeSpec>,
  relations: readonly UmlClassRelationSpec[],
  maxCols: number,
): ReadonlyMap<string, number> => {
  const memberSet = new Set(componentIds);
  const inheritanceTargets = new Set<string>();
  const inheritanceSources = new Set<string>();

  for (const rel of relations) {
    if (!memberSet.has(rel.from) || !memberSet.has(rel.to) || rel.from === rel.to) {
      continue;
    }
    if (rel.kind === "extends" || rel.kind === "implements") {
      inheritanceTargets.add(rel.to);
      inheritanceSources.add(rel.from);
    }
  }

  const rawCols = new Map<string, number>();
  for (const id of componentIds) {
    rawCols.set(
      id,
      resolveRoleColumn(id, classById, inheritanceTargets, inheritanceSources, maxCols),
    );
  }

  const distinctCols = [...new Set(rawCols.values())].sort((a, b) => a - b);
  const normalized = new Map<string, number>();
  for (const [id, col] of rawCols.entries()) {
    const compactIdx = distinctCols.indexOf(col);
    normalized.set(id, compactIdx >= 0 ? Math.min(compactIdx, maxCols - 1) : 0);
  }
  return normalized;
};

interface ComponentLayoutGraph {
  readonly classById: ReadonlyMap<string, UmlClassNodeSpec>;
  readonly relations: readonly UmlClassRelationSpec[];
  readonly adj: ReadonlyMap<string, ReadonlySet<string>>;
}

const placeConnectedComponentLeftToRight = (
  componentIds: readonly string[],
  graph: ComponentLayoutGraph,
  startRow: number,
  maxCols: number,
): {
  readonly entries: readonly { readonly id: string; readonly row: number; readonly col: number }[];
  readonly nextRow: number;
} => {
  const { classById, relations, adj } = graph;
  const colById = assignLeftToRightRoleColumns(componentIds, classById, relations, maxCols);
  const buckets = new Map<number, string[]>();
  for (const id of componentIds) {
    const col = colById.get(id) ?? 0;
    let list = buckets.get(col);
    if (list === undefined) {
      list = [];
      buckets.set(col, list);
    }
    list.push(id);
  }

  const sortedCols = [...buckets.keys()].sort((a, b) => a - b);
  const placedRowById = new Map<string, number>();
  const entries: { readonly id: string; readonly row: number; readonly col: number }[] = [];
  let maxRowUsed = startRow;

  const avgNeighborRow = (nodeId: string): number => {
    let sum = 0;
    let count = 0;
    for (const neighbor of adj.get(nodeId) ?? []) {
      const r = placedRowById.get(neighbor);
      if (r !== undefined) {
        sum += r;
        count += 1;
      }
    }
    return count > 0 ? sum / count : Number.POSITIVE_INFINITY;
  };

  for (const col of sortedCols) {
    const ids = buckets.get(col) ?? [];
    ids.sort((left, right) => {
      const leftAvg = avgNeighborRow(left);
      const rightAvg = avgNeighborRow(right);
      if (leftAvg !== rightAvg) {
        return leftAvg - rightAvg;
      }
      return (adj.get(right)?.size ?? 0) - (adj.get(left)?.size ?? 0);
    });
    for (let idx = 0; idx < ids.length; idx += 1) {
      const id = ids[idx];
      if (id === undefined) {
        continue;
      }
      const row = startRow + idx;
      placedRowById.set(id, row);
      entries.push({ id, row, col });
      if (row > maxRowUsed) {
        maxRowUsed = row;
      }
    }
  }

  return { entries, nextRow: maxRowUsed + 1 };
};

const orderAndPlaceClasses = (
  page: UmlClassDiagramPageSpec,
  maxCols: number,
): { readonly placedClasses: readonly PlacedUmlClass[]; readonly totalRows: number } => {
  const relations = page.relations ?? [];
  const classById = new Map(page.classes.map((cls) => [cls.id, cls]));
  const adj = buildUndirectedAdjacency(page.classes, relations);
  const allComponents = extractConnectedComponents(page.classes, adj);

  const connected = allComponents
    .filter((comp) => comp.length >= 2)
    .sort((left, right) => right.length - left.length);
  const standaloneIds = allComponents
    .filter((comp) => comp.length === 1)
    .map((comp) => comp[0] ?? "");

  const placedClasses: PlacedUmlClass[] = [];
  let currentRow = 0;

  const layoutGraph: ComponentLayoutGraph = { classById, relations, adj };
  for (const componentIds of connected) {
    const result = placeConnectedComponentLeftToRight(
      componentIds,
      layoutGraph,
      currentRow,
      maxCols,
    );
    for (const entry of result.entries) {
      const cls = classById.get(entry.id);
      if (cls !== undefined) {
        placedClasses.push({ cls, globalRow: entry.row, col: entry.col });
      }
    }
    currentRow = result.nextRow;
  }

  for (let idx = 0; idx < standaloneIds.length; idx += 1) {
    const id = standaloneIds[idx];
    const cls = id !== undefined ? classById.get(id) : undefined;
    if (cls === undefined) {
      continue;
    }
    const col = idx % maxCols;
    if (col === 0 && idx > 0) {
      currentRow += 1;
    }
    placedClasses.push({ cls, globalRow: currentRow, col });
  }

  const totalRows = placedClasses.reduce((maxRow, item) => Math.max(maxRow, item.globalRow + 1), 1);
  return { placedClasses, totalRows };
};

const MAX_CLASSES_PER_TAB = 8;
const MAX_FOCUSED_UML_TABS = 5;

const resolveDominantModuleGroup = (
  componentIds: readonly string[],
  classById: ReadonlyMap<string, UmlClassNodeSpec>,
): string => {
  const counts = new Map<string, number>();
  for (const id of componentIds) {
    const group = classById.get(id)?.moduleGroup;
    if (group !== undefined && group.length > 0 && group !== "core") {
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
  }
  let topGroup = "core";
  let topCount = 0;
  for (const [group, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topGroup = group;
    }
  }
  return topGroup;
};

const buildClusterTitle = (
  clusterClasses: readonly UmlClassNodeSpec[],
  clusterRelations: readonly UmlClassRelationSpec[],
  tabNumber: number,
): string => {
  const inDegree = new Map<string, number>();
  for (const rel of clusterRelations) {
    if (rel.kind === "implements" || rel.kind === "extends") {
      inDegree.set(rel.to, (inDegree.get(rel.to) ?? 0) + 3);
    } else {
      inDegree.set(rel.to, (inDegree.get(rel.to) ?? 0) + 1);
    }
  }
  let topCls = clusterClasses[0];
  let bestScore = -1;
  for (const cls of clusterClasses) {
    const score = (inDegree.get(cls.id) ?? 0) + (cls.stereotype === "interface" ? 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      topCls = cls;
    }
  }
  return topCls !== undefined ? `UML: ${topCls.name}` : `UML Domain ${tabNumber}`;
};

const partitionClassesIntoFocusedTabs = (
  classes: readonly UmlClassNodeSpec[],
  relations: readonly UmlClassRelationSpec[],
  projectName: string,
): readonly UmlClassDiagramPageSpec[] => {
  if (classes.length === 0) {
    return [];
  }
  if (classes.length <= MAX_CLASSES_PER_TAB) {
    return [
      {
        diagramKind: "uml-class",
        id: "uml-class-auto",
        title: `${projectName} UML Class Diagram`,
        classes,
        relations,
      },
    ];
  }

  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const adj = buildUndirectedAdjacency(classes, relations);
  const components = extractConnectedComponents(classes, adj)
    .filter((comp) => comp.length >= 2)
    .sort((left, right) => right.length - left.length);

  const buckets: { readonly group: string; readonly ids: string[] }[] = [];
  for (const comp of components) {
    const trimmed = comp.slice(0, MAX_CLASSES_PER_TAB);
    const group = resolveDominantModuleGroup(trimmed, classById);
    const sameGroupBucket = buckets.find(
      (bucket) =>
        bucket.group === group && bucket.ids.length + trimmed.length <= MAX_CLASSES_PER_TAB,
    );
    if (sameGroupBucket !== undefined) {
      sameGroupBucket.ids.push(...trimmed);
    } else if (buckets.length < MAX_FOCUSED_UML_TABS) {
      buckets.push({ group, ids: [...trimmed] });
    } else if (group === "core") {
      const fallbackBucket = buckets.find(
        (bucket) => bucket.ids.length + trimmed.length <= MAX_CLASSES_PER_TAB,
      );
      if (fallbackBucket !== undefined) {
        fallbackBucket.ids.push(...trimmed);
      }
    }
  }

  if (buckets.length === 0) {
    buckets.push({
      group: "core",
      ids: classes.slice(0, MAX_CLASSES_PER_TAB).map((cls) => cls.id),
    });
  }

  return buckets.map((bucket, idx) => {
    const idSet = new Set(bucket.ids);
    const tabClasses = bucket.ids
      .map((id) => classById.get(id))
      .filter((cls): cls is UmlClassNodeSpec => cls !== undefined);
    const tabRelations = relations.filter((rel) => idSet.has(rel.from) && idSet.has(rel.to));
    return {
      diagramKind: "uml-class",
      id: `uml-class-domain-${idx + 1}`,
      title: buildClusterTitle(tabClasses, tabRelations, idx + 1),
      classes: tabClasses,
      relations: tabRelations,
    };
  });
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

class UmlClassLayoutService {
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
  public computeClassDimensions(cls: UmlClassNodeSpec): {
    readonly stereotype: UmlClassStereotype;
    readonly headerH: number;
    readonly attrH: number;
    readonly methodH: number;
    readonly totalH: number;
  } {
    return computeClassDimensions(cls);
  }

  public orderAndPlaceClasses(
    page: UmlClassDiagramPageSpec,
    maxCols: number,
  ): { readonly placedClasses: readonly PlacedUmlClass[]; readonly totalRows: number } {
    return orderAndPlaceClasses(page, maxCols);
  }

  public partitionClassesIntoFocusedTabs(
    classes: readonly UmlClassNodeSpec[],
    relations: readonly UmlClassRelationSpec[],
    projectName: string,
  ): readonly UmlClassDiagramPageSpec[] {
    return partitionClassesIntoFocusedTabs(classes, relations, projectName);
  }
}

export const umlClassLayoutService = new UmlClassLayoutService();
