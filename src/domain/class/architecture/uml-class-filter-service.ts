import type {
  ScannedUmlClassCandidate,
  UmlClassRelationSpec,
  UmlRelationKind,
} from "../../model/uml-diagram.js";

const SKIPPED_METHOD_NAMES: ReadonlySet<string> = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "constructor",
  "toString",
  "toJSON",
  "valueOf",
  "hashCode",
  "equals",
  "clone",
]);
const GETTER_SETTER_METHOD_PATTERN = /^(?:get|set)[A-Z]/;
const BOILERPLATE_CARRIER_NAME_PATTERN =
  /(?:Dto|DTO|Request|Response|Props|Params|Payload|Options)$/;
const PRESENTATION_ROLE_NAME_PATTERN = /(Controller|ViewModel|Presenter|Bloc|Command|Tool)$/;
const PRESENTATION_PATH_PATTERN =
  /(?:^|\/)(?:presentation|views?|screens?|controllers?|cli\/class\/commands|mcp\/class\/tools)\//i;
const DOMAIN_CORE_PATH_PATTERN = /(?:^|\/)(?:domain|core|sdk)\//i;
const SUBDOMAIN_FOLDER_PATTERN = /(?:^|\/)(?:domain|adapters)\/class\/([a-z]+)\//i;

const MODULE_GROUP_MATCHERS: ReadonlyArray<{
  readonly group: string;
  readonly pattern: RegExp;
}> = [
  { group: "architecture", pattern: /(?:arch|drawio|uml|mermaid|diagram|mx-cell)/i },
  { group: "git", pattern: /(?:git|commit|merge|worktree|verify|verifier|verification|branch)/i },
  { group: "scan", pattern: /(?:scan|owasp|sonar|trust|metric|hexagonal-boundary)/i },
  {
    group: "knowledge",
    pattern: /(?:knowledge|playbook|pattern|markdown|frontmatter|stack|config|doctor)/i,
  },
  { group: "workspace", pattern: /(?:scaffold|install|init|env|prompt|workspace)/i },
  { group: "foundation", pattern: /(?:lexer|diagnostic|xml-text|http-json|filesystem-path)/i },
];

const inferModuleGroup = (cls: ScannedUmlClassCandidate): string => {
  const folderMatch = SUBDOMAIN_FOLDER_PATTERN.exec(cls.relativeFilePath);
  if (folderMatch?.[1] !== undefined) {
    return folderMatch[1].toLowerCase();
  }
  const combined = `${cls.relativeFilePath} ${cls.name}`;
  for (const matcher of MODULE_GROUP_MATCHERS) {
    if (matcher.pattern.test(combined)) {
      return matcher.group;
    }
  }
  return "core";
};

const RELATION_SELECTION_WEIGHT: Readonly<Record<UmlRelationKind, number>> = {
  implements: 42,
  extends: 34,
  composition: 22,
  aggregation: 16,
  dependency: 12,
  association: 6,
  include: 6,
  extend: 6,
};

interface RelationCollector {
  readonly relations: UmlClassRelationSpec[];
  readonly seenKeys: Set<string>;
}

const isBoilerplateMethodName = (methodName: string): boolean => {
  return SKIPPED_METHOD_NAMES.has(methodName) || GETTER_SETTER_METHOD_PATTERN.test(methodName);
};

const selectSpecificationMethods = (
  methods: readonly string[],
  maxCount: number,
): readonly string[] => {
  const hasPublicOrProtected = methods.some((method) => !method.startsWith("- "));
  const filtered = hasPublicOrProtected
    ? methods.filter((method) => !method.startsWith("- "))
    : methods;
  return filtered.slice(0, maxCount);
};

const addRelationsForNames = (
  fromId: string,
  targetNames: readonly string[],
  kind: UmlRelationKind,
  nameToId: ReadonlyMap<string, string>,
  collector: RelationCollector,
): void => {
  for (const rawTarget of targetNames) {
    const [targetName, multiplicity] = rawTarget.split("|");
    const targetId = targetName !== undefined ? nameToId.get(targetName) : undefined;
    if (targetId === undefined || targetId === fromId) {
      continue;
    }
    const hasStrongerLink =
      kind === "dependency" &&
      (collector.seenKeys.has(`${fromId}->${targetId}:aggregation`) ||
        collector.seenKeys.has(`${fromId}->${targetId}:composition`));
    if (hasStrongerLink) {
      continue;
    }
    const key = `${fromId}->${targetId}:${kind}`;
    if (!collector.seenKeys.has(key)) {
      collector.seenKeys.add(key);
      collector.relations.push({
        from: fromId,
        to: targetId,
        kind,
        multiplicity:
          multiplicity !== undefined && multiplicity.length > 0 ? multiplicity : undefined,
      });
    }
  }
};

const addImplicitGoInterfaceRelations = (
  classes: readonly ScannedUmlClassCandidate[],
  collector: RelationCollector,
): void => {
  const interfaces = classes.filter(
    (cls) => cls.stereotype === "interface" && cls.publicMethodNames.length > 0,
  );
  const goStructs = classes.filter((cls) => cls.isGoStruct === true);

  for (const structCls of goStructs) {
    const structMethods = new Set(structCls.publicMethodNames);
    for (const iface of interfaces) {
      if (iface.id === structCls.id) {
        continue;
      }
      const isSatisfied = iface.publicMethodNames.every((name) => structMethods.has(name));
      const key = `${structCls.id}->${iface.id}:implements`;
      if (isSatisfied && !collector.seenKeys.has(key)) {
        collector.seenKeys.add(key);
        collector.relations.push({ from: structCls.id, to: iface.id, kind: "implements" });
      }
    }
  }
};

const buildRelations = (
  classes: readonly ScannedUmlClassCandidate[],
): readonly UmlClassRelationSpec[] => {
  const nameToId = new Map(classes.map((cls) => [cls.name, cls.id]));
  const collector: RelationCollector = { relations: [], seenKeys: new Set<string>() };

  for (const cls of classes) {
    addRelationsForNames(cls.id, cls.extendsNames, "extends", nameToId, collector);
    addRelationsForNames(cls.id, cls.implementsNames, "implements", nameToId, collector);
    addRelationsForNames(cls.id, cls.compositionNames, "composition", nameToId, collector);
    addRelationsForNames(cls.id, cls.fieldTypeNames, "aggregation", nameToId, collector);
    addRelationsForNames(cls.id, cls.methodTypeNames, "dependency", nameToId, collector);
  }

  addImplicitGoInterfaceRelations(classes, collector);
  return collector.relations;
};

const isPureBoilerplateCarrier = (cls: ScannedUmlClassCandidate): boolean => {
  if (cls.stereotype === "interface" || cls.stereotype === "abstract") {
    return false;
  }
  if (!BOILERPLATE_CARRIER_NAME_PATTERN.test(cls.name)) {
    return false;
  }
  const behavioralMethods = cls.publicMethodNames.filter((name) => name !== "fromArgs");
  return behavioralMethods.length === 0;
};

const resolvePresentationRole = (cls: ScannedUmlClassCandidate): string | null => {
  if (cls.stereotype === "interface" || cls.stereotype === "abstract") {
    return null;
  }
  const nameMatch = PRESENTATION_ROLE_NAME_PATTERN.exec(cls.name);
  if (nameMatch?.[1] !== undefined) {
    return nameMatch[1];
  }
  if (PRESENTATION_PATH_PATTERN.test(cls.relativeFilePath)) {
    return "Screen";
  }
  return null;
};

const countRelationDegrees = (
  relations: readonly UmlClassRelationSpec[],
): ReadonlyMap<string, number> => {
  const degrees = new Map<string, number>();
  for (const rel of relations) {
    degrees.set(rel.from, (degrees.get(rel.from) ?? 0) + 1);
    degrees.set(rel.to, (degrees.get(rel.to) ?? 0) + 1);
  }
  return degrees;
};

const capRepetitivePresentationClasses = (
  candidates: readonly ScannedUmlClassCandidate[],
): readonly ScannedUmlClassCandidate[] => {
  const nonPresentation: ScannedUmlClassCandidate[] = [];
  const presentationByRole = new Map<string, ScannedUmlClassCandidate[]>();

  for (const cls of candidates) {
    const role = resolvePresentationRole(cls);
    if (role === null) {
      nonPresentation.push(cls);
      continue;
    }
    const bucket = presentationByRole.get(role) ?? [];
    bucket.push(cls);
    presentationByRole.set(role, bucket);
  }

  if (nonPresentation.length === 0) {
    return candidates;
  }

  const degreeMap = countRelationDegrees(buildRelations(candidates));
  const kept: ScannedUmlClassCandidate[] = [...nonPresentation];

  for (const group of presentationByRole.values()) {
    const sorted = [...group].sort((left, right) => {
      const degreeDiff = (degreeMap.get(right.id) ?? 0) - (degreeMap.get(left.id) ?? 0);
      if (degreeDiff !== 0) {
        return degreeDiff;
      }
      const methodDiff = right.publicMethodNames.length - left.publicMethodNames.length;
      return methodDiff !== 0 ? methodDiff : left.name.localeCompare(right.name);
    });
    const representative = sorted[0];
    if (representative !== undefined) {
      kept.push(representative);
    }
  }

  return kept;
};

const scoreEndpointPriority = (cls: ScannedUmlClassCandidate | undefined): number => {
  if (cls === undefined) {
    return 0;
  }
  let score = cls.isExported ? 10 : 0;
  if (DOMAIN_CORE_PATH_PATTERN.test(cls.relativeFilePath)) {
    score += 18;
  }
  if (cls.stereotype === "interface" || cls.stereotype === "abstract") {
    score += 10;
  } else if (cls.stereotype === "service") {
    score += 14;
  } else if (cls.stereotype === "value-object") {
    score -= 20;
  }
  if (resolvePresentationRole(cls) !== null) {
    score -= 10;
  }
  return score;
};

const countUnselectedEndpoints = (
  selectedIds: ReadonlySet<string>,
  fromId: string,
  toId: string,
): number => {
  let needed = 0;
  if (!selectedIds.has(fromId)) {
    needed += 1;
  }
  if (!selectedIds.has(toId)) {
    needed += 1;
  }
  return needed;
};

const prioritizeClasses = (
  classes: readonly ScannedUmlClassCandidate[],
  maxClasses: number,
): readonly ScannedUmlClassCandidate[] => {
  const uniqueByName = new Map<string, ScannedUmlClassCandidate>();
  for (const cls of classes) {
    if (!uniqueByName.has(cls.name)) {
      uniqueByName.set(cls.name, cls);
    }
  }
  const deduplicated = [...uniqueByName.values()];
  const nonCarriers = deduplicated.filter((cls) => !isPureBoilerplateCarrier(cls));
  const withoutCarriers = nonCarriers.length > 0 ? nonCarriers : deduplicated;
  const behavioralOnly = withoutCarriers.filter((cls) => cls.stereotype !== "value-object");
  const withoutDataShapes = behavioralOnly.length >= 6 ? behavioralOnly : withoutCarriers;
  const filtered = capRepetitivePresentationClasses(withoutDataShapes).map((cls) => ({
    ...cls,
    moduleGroup: cls.moduleGroup ?? inferModuleGroup(cls),
  }));

  if (filtered.length <= maxClasses) {
    return filtered;
  }

  const classById = new Map(filtered.map((cls) => [cls.id, cls]));
  const scoredRelations = [...buildRelations(filtered)].sort((left, right) => {
    const leftScore =
      RELATION_SELECTION_WEIGHT[left.kind] +
      scoreEndpointPriority(classById.get(left.from)) +
      scoreEndpointPriority(classById.get(left.to));
    const rightScore =
      RELATION_SELECTION_WEIGHT[right.kind] +
      scoreEndpointPriority(classById.get(right.from)) +
      scoreEndpointPriority(classById.get(right.to));
    return rightScore - leftScore;
  });

  const maxSelectedEnums = 4;
  let selectedEnumCount = 0;
  const selectedIds = new Set<string>();
  const selected: ScannedUmlClassCandidate[] = [];
  const canSelectCandidate = (id: string): boolean => {
    if (selectedIds.has(id)) {
      return true;
    }
    const cls = classById.get(id);
    if (cls === undefined) {
      return false;
    }
    return cls.stereotype !== "enum" || selectedEnumCount < maxSelectedEnums;
  };
  const trySelect = (id: string): void => {
    if (selectedIds.has(id) || selected.length >= maxClasses) {
      return;
    }
    const cls = classById.get(id);
    if (cls !== undefined && (cls.stereotype !== "enum" || selectedEnumCount < maxSelectedEnums)) {
      selectedIds.add(id);
      selected.push(cls);
      if (cls.stereotype === "enum") {
        selectedEnumCount += 1;
      }
    }
  };

  for (const rel of scoredRelations) {
    if (selected.length >= maxClasses) {
      break;
    }
    const needed = countUnselectedEndpoints(selectedIds, rel.from, rel.to);
    if (
      selected.length + needed <= maxClasses &&
      canSelectCandidate(rel.from) &&
      canSelectCandidate(rel.to)
    ) {
      trySelect(rel.to);
      trySelect(rel.from);
    }
  }

  if (selected.length < maxClasses) {
    const remaining = filtered
      .filter((cls) => !selectedIds.has(cls.id))
      .sort((left, right) => {
        const scoreDiff = scoreEndpointPriority(right) - scoreEndpointPriority(left);
        if (scoreDiff !== 0) {
          return scoreDiff;
        }
        return (
          right.methods.length +
          right.attributes.length -
          (left.methods.length + left.attributes.length)
        );
      });
    for (const cls of remaining) {
      trySelect(cls.id);
    }
  }

  return selected;
};

class UmlClassFilterService {
  public isBoilerplateMethodName(methodName: string): boolean {
    return isBoilerplateMethodName(methodName);
  }

  public selectSpecificationMethods(
    methods: readonly string[],
    maxCount: number,
  ): readonly string[] {
    return selectSpecificationMethods(methods, maxCount);
  }

  public buildRelations(
    classes: readonly ScannedUmlClassCandidate[],
  ): readonly UmlClassRelationSpec[] {
    return buildRelations(classes);
  }

  public prioritizeClasses(
    classes: readonly ScannedUmlClassCandidate[],
    maxClasses: number,
  ): readonly ScannedUmlClassCandidate[] {
    return prioritizeClasses(classes, maxClasses);
  }
}

export const umlClassFilterService = new UmlClassFilterService();
