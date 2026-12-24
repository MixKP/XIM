import type {
  UmlClassDiagramPageSpec,
  UmlClassNodeSpec,
  UmlClassRelationSpec,
  UmlClassStereotype,
} from "../model/uml-diagram.js";

const CLASS_LINE_HEIGHT = 18;
const CLASS_DIVIDER_HEIGHT = 8;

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
  const headerH = stereotype === "class" ? 30 : 42;
  const attrH = Math.max(22, (cls.attributes?.length ?? 0) * CLASS_LINE_HEIGHT + 8);
  const methodH = Math.max(22, (cls.methods?.length ?? 0) * CLASS_LINE_HEIGHT + 8);
  return {
    stereotype,
    headerH,
    attrH,
    methodH,
    totalH: headerH + attrH + CLASS_DIVIDER_HEIGHT + methodH,
  };
};

interface PlacedUmlClass {
  readonly cls: UmlClassNodeSpec;
  readonly globalRow: number;
  readonly col: number;
}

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

const partitionComponentRelations = (
  memberSet: ReadonlySet<string>,
  relations: readonly UmlClassRelationSpec[],
): {
  readonly inheritancePairs: readonly { readonly parent: string; readonly child: string }[];
  readonly otherPairs: readonly { readonly from: string; readonly to: string }[];
} => {
  const inheritancePairs: { readonly parent: string; readonly child: string }[] = [];
  const otherPairs: { readonly from: string; readonly to: string }[] = [];
  for (const rel of relations) {
    if (!memberSet.has(rel.from) || !memberSet.has(rel.to) || rel.from === rel.to) {
      continue;
    }
    if (rel.kind === "extends" || rel.kind === "implements") {
      inheritancePairs.push({ parent: rel.to, child: rel.from });
    } else {
      otherPairs.push({ from: rel.from, to: rel.to });
    }
  }
  return { inheritancePairs, otherPairs };
};

const relaxInheritanceTiers = (
  tiers: Map<string, number>,
  inheritancePairs: readonly { readonly parent: string; readonly child: string }[],
  maxPasses: number,
): void => {
  for (let pass = 0; pass < maxPasses; pass += 1) {
    let didChange = false;
    for (const pair of inheritancePairs) {
      const parentTier = tiers.get(pair.parent) ?? 0;
      const childTier = tiers.get(pair.child) ?? 0;
      if (childTier <= parentTier) {
        tiers.set(pair.child, parentTier + 1);
        didChange = true;
      }
    }
    if (!didChange) {
      break;
    }
  }
};

const computeComponentTiers = (
  componentIds: readonly string[],
  relations: readonly UmlClassRelationSpec[],
): ReadonlyMap<string, number> => {
  const memberSet = new Set(componentIds);
  const tiers = new Map<string, number>();
  for (const id of componentIds) {
    tiers.set(id, 0);
  }

  const { inheritancePairs, otherPairs } = partitionComponentRelations(memberSet, relations);
  relaxInheritanceTiers(tiers, inheritancePairs, Math.max(1, componentIds.length));

  const inheritanceLocked = new Set<string>();
  for (const pair of inheritancePairs) {
    inheritanceLocked.add(pair.parent);
    inheritanceLocked.add(pair.child);
  }

  for (const pair of otherPairs) {
    if (inheritanceLocked.has(pair.to)) {
      continue;
    }
    const fromTier = tiers.get(pair.from) ?? 0;
    const toTier = tiers.get(pair.to) ?? 0;
    if (toTier <= fromTier) {
      tiers.set(pair.to, fromTier + 1);
    }
  }

  return tiers;
};

const computeNeighborColumnAverage = (
  nodeId: string,
  adj: ReadonlyMap<string, ReadonlySet<string>>,
  placedColById: ReadonlyMap<string, number>,
): number => {
  let sum = 0;
  let count = 0;
  for (const neighbor of adj.get(nodeId) ?? []) {
    const col = placedColById.get(neighbor);
    if (col !== undefined) {
      sum += col;
      count += 1;
    }
  }
  return count > 0 ? sum / count : Number.POSITIVE_INFINITY;
};

const placeConnectedComponent = (
  componentIds: readonly string[],
  relations: readonly UmlClassRelationSpec[],
  adj: ReadonlyMap<string, ReadonlySet<string>>,
  startRow: number,
  maxCols: number,
): {
  readonly entries: readonly { readonly id: string; readonly row: number; readonly col: number }[];
  readonly nextRow: number;
} => {
  const tiers = computeComponentTiers(componentIds, relations);
  const byTier = new Map<number, string[]>();
  for (const id of componentIds) {
    const tier = tiers.get(id) ?? 0;
    let list = byTier.get(tier);
    if (list === undefined) {
      list = [];
      byTier.set(tier, list);
    }
    list.push(id);
  }

  const sortedTiers = [...byTier.keys()].sort((a, b) => a - b);
  const placedColById = new Map<string, number>();
  const entries: { readonly id: string; readonly row: number; readonly col: number }[] = [];
  let currentRow = startRow;

  for (const tier of sortedTiers) {
    const ids = byTier.get(tier) ?? [];
    ids.sort((left, right) => {
      const leftAvg = computeNeighborColumnAverage(left, adj, placedColById);
      const rightAvg = computeNeighborColumnAverage(right, adj, placedColById);
      if (leftAvg !== rightAvg) {
        return leftAvg - rightAvg;
      }
      const leftDeg = adj.get(left)?.size ?? 0;
      const rightDeg = adj.get(right)?.size ?? 0;
      return rightDeg - leftDeg;
    });

    for (let idx = 0; idx < ids.length; idx += 1) {
      const id = ids[idx];
      if (id === undefined) {
        continue;
      }
      const col = idx % maxCols;
      if (col === 0 && idx > 0) {
        currentRow += 1;
      }
      placedColById.set(id, col);
      entries.push({ id, row: currentRow, col });
    }
    currentRow += 1;
  }

  return { entries, nextRow: currentRow };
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

  for (const componentIds of connected) {
    const result = placeConnectedComponent(componentIds, relations, adj, currentRow, maxCols);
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

class UmlClassLayoutService {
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
}

export const umlClassLayoutService = new UmlClassLayoutService();
