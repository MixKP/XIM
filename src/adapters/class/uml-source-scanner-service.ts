import path from "node:path";
import { codeLexerService } from "../../domain/class/code-lexer-service.js";
import { umlClassLayoutService } from "../../domain/class/uml-class-layout-service.js";
import type { LexicalToken } from "../../domain/model/code-scan.js";
import type {
  UmlClassDiagramPageSpec,
  UmlClassNodeSpec,
  UmlClassRelationSpec,
  UmlClassStereotype,
  UmlRelationKind,
} from "../../domain/model/uml-diagram.js";
import { directoryTechService } from "./directory-tech-service.js";
import { filesystemPathService } from "./filesystem-path-service.js";

const MAX_SCAN_FILES = 140;
const MAX_UML_CLASSES = 28;
const MAX_MEMBERS_PER_COMPARTMENT = 6;
const BRACE_OOP_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|java|kt|cs|go|rs)$/i;
const PYTHON_FILE_PATTERN = /\.py$/i;
const TEST_FILE_PATTERN = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[A-Za-z0-9]+$/i;
const MODIFIER_WORDS: ReadonlySet<string> = new Set([
  "public",
  "private",
  "protected",
  "readonly",
  "static",
  "async",
  "override",
  "abstract",
  "final",
  "export",
  "declare",
]);
const SKIPPED_METHOD_NAMES: ReadonlySet<string> = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "constructor",
]);
const PYTHON_CLASS_PATTERN = /^class\s+([A-Z][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?\s*:/;
const PYTHON_DEF_PATTERN = /^\s{2,}def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/;

interface RawScannedClass {
  readonly id: string;
  readonly name: string;
  readonly stereotype: UmlClassStereotype;
  readonly isExported: boolean;
  readonly attributes: readonly string[];
  readonly methods: readonly string[];
  readonly extendsNames: readonly string[];
  readonly implementsNames: readonly string[];
  readonly fieldTypeNames: readonly string[];
  readonly methodTypeNames: readonly string[];
}

interface ParsedBodyAccumulator {
  readonly attributes: string[];
  readonly methods: string[];
  readonly fieldTypeNames: string[];
  readonly methodTypeNames: string[];
}

const toNonEmptyList = (items: readonly string[]): readonly string[] | undefined => {
  return items.length > 0 ? items : undefined;
};

const toClassId = (name: string): string => {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");
};

const readHeaderTypeList = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): readonly string[] => {
  const names: string[] = [];
  let angleDepth = 0;
  for (let idx = startIndex; idx < endIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (val === "<") {
      angleDepth += 1;
    } else if (val === ">") {
      angleDepth = Math.max(0, angleDepth - 1);
    } else if (angleDepth === 0 && (val === "implements" || val === "extends" || val === "{")) {
      break;
    } else if (angleDepth === 0 && /^[A-Z][A-Za-z0-9_]*$/.test(val)) {
      names.push(val);
    }
  }
  return names;
};

const findHeaderClauseNames = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  braceIndex: number,
  keyword: "extends" | "implements",
): readonly string[] => {
  for (let idx = startIndex; idx < braceIndex; idx += 1) {
    if (tokens[idx]?.value === keyword) {
      return readHeaderTypeList(tokens, idx + 1, braceIndex);
    }
  }
  return [];
};

const collectTypeIdentifiers = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): readonly string[] => {
  const types: string[] = [];
  for (let idx = startIndex; idx < endIndex; idx += 1) {
    const token = tokens[idx];
    if (token?.kind === "word" && /^[A-Z][A-Za-z0-9_]*$/.test(token.value)) {
      types.push(token.value);
    }
  }
  return types;
};

const extractVisibilitySymbol = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  memberIndex: number,
): string => {
  for (let idx = startIndex; idx < memberIndex; idx += 1) {
    const val = tokens[idx]?.value;
    if (val === "private") {
      return "-";
    }
    if (val === "protected") {
      return "#";
    }
  }
  return "+";
};

const readCompactSlice = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): string => {
  const slice = tokens
    .slice(startIndex, Math.min(endIndex, startIndex + 8))
    .map((token) => token.value)
    .join(" ");
  return slice.replace(/\s+([,<>():;])/g, "$1").replace(/([(<])\s+/g, "$1");
};

const findStatementEnd = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  limitIndex: number,
): number => {
  let idx = startIndex;
  while (idx < limitIndex) {
    const val = tokens[idx]?.value;
    if (val === ";") {
      return idx + 1;
    }
    if (val === "{") {
      const closeIdx = codeLexerService.findMatchingDelim(tokens, idx, "{", "}");
      return closeIdx !== -1 ? closeIdx + 1 : limitIndex;
    }
    idx += 1;
  }
  return limitIndex;
};

const parseMethodMember = (
  tokens: readonly LexicalToken[],
  cursor: number,
  closeBraceIdx: number,
  visibility: string,
  acc: ParsedBodyAccumulator,
): number => {
  const nameValue = tokens[cursor]?.value ?? "";
  const parenIdx = tokens.findIndex(
    (tok, idx) => idx > cursor && idx < closeBraceIdx && tok.value === "(",
  );
  const closeParenIdx =
    parenIdx !== -1 ? codeLexerService.findMatchingDelim(tokens, parenIdx, "(", ")") : -1;
  const nextAfter = findStatementEnd(
    tokens,
    closeParenIdx !== -1 ? closeParenIdx + 1 : cursor + 1,
    closeBraceIdx,
  );
  if (!SKIPPED_METHOD_NAMES.has(nameValue) && acc.methods.length < MAX_MEMBERS_PER_COMPARTMENT) {
    acc.methods.push(`${visibility} ${nameValue}()`);
  }
  if (closeParenIdx !== -1) {
    acc.methodTypeNames.push(...collectTypeIdentifiers(tokens, parenIdx, nextAfter));
  }
  return nextAfter;
};

const COLLECTION_TYPE_PATTERN =
  /\[\s*\]|\b(?:Array|ReadonlyArray|Set|ReadonlySet|Map|ReadonlyMap|List)\s*</;

const parseFieldMember = (
  tokens: readonly LexicalToken[],
  cursor: number,
  closeBraceIdx: number,
  visibility: string,
  acc: ParsedBodyAccumulator,
): number => {
  const nameValue = tokens[cursor]?.value ?? "";
  const nextVal = tokens[cursor + 1]?.value;
  const nextAfter = findStatementEnd(tokens, cursor + 1, closeBraceIdx);
  const colonIdx = nextVal === "?" ? cursor + 2 : cursor + 1;
  const typeSnippet = readCompactSlice(tokens, colonIdx + 1, nextAfter - 1);
  if (acc.attributes.length < MAX_MEMBERS_PER_COMPARTMENT && typeSnippet.length > 0) {
    acc.attributes.push(`${visibility} ${nameValue}: ${typeSnippet}`);
  }
  const isCollection = COLLECTION_TYPE_PATTERN.test(typeSnippet);
  for (const typeName of collectTypeIdentifiers(tokens, colonIdx, nextAfter)) {
    acc.fieldTypeNames.push(isCollection ? `${typeName}|1..*` : `${typeName}|1`);
  }
  return nextAfter;
};

const parseBraceClassBody = (
  tokens: readonly LexicalToken[],
  openBraceIdx: number,
  closeBraceIdx: number,
): ParsedBodyAccumulator => {
  const acc: ParsedBodyAccumulator = {
    attributes: [],
    methods: [],
    fieldTypeNames: [],
    methodTypeNames: [],
  };
  let cursor = openBraceIdx + 1;

  while (cursor < closeBraceIdx) {
    const stmtStart = cursor;
    while (cursor < closeBraceIdx && MODIFIER_WORDS.has(tokens[cursor]?.value ?? "")) {
      cursor += 1;
    }
    const nameToken = tokens[cursor];
    if (nameToken === undefined || nameToken.kind !== "word") {
      cursor += 1;
      continue;
    }
    const nextVal = tokens[cursor + 1]?.value;
    const visibility = extractVisibilitySymbol(tokens, stmtStart, cursor);
    if (nextVal === "(" || nextVal === "<") {
      cursor = parseMethodMember(tokens, cursor, closeBraceIdx, visibility, acc);
    } else if (nextVal === ":" || nextVal === "?" || nextVal === "=") {
      cursor = parseFieldMember(tokens, cursor, closeBraceIdx, visibility, acc);
    } else {
      cursor = findStatementEnd(tokens, cursor + 1, closeBraceIdx);
    }
  }

  return acc;
};

const resolveStereotype = (
  keyword: string,
  prevKeyword: string,
  name: string,
): UmlClassStereotype => {
  if (keyword === "interface" || keyword === "trait") {
    return "interface";
  }
  if (keyword === "enum") {
    return "enum";
  }
  if (prevKeyword === "abstract") {
    return "abstract";
  }
  return name.endsWith("Service") ? "service" : "class";
};

const scanBraceSourceFile = (rawSource: string): readonly RawScannedClass[] => {
  const masked = codeLexerService.maskCodeSource(rawSource);
  const tokens = codeLexerService.tokenize(masked);
  const found: RawScannedClass[] = [];

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    const isDeclKeyword =
      val === "class" ||
      val === "interface" ||
      val === "enum" ||
      val === "struct" ||
      val === "trait";
    if (!isDeclKeyword) {
      continue;
    }
    const nameToken = tokens[idx + 1];
    if (nameToken === undefined || !/^[A-Z][A-Za-z0-9_]*$/.test(nameToken.value)) {
      continue;
    }
    const openBraceIdx = tokens.findIndex(
      (tok, pos) => pos > idx + 1 && pos < idx + 28 && tok.value === "{",
    );
    if (openBraceIdx === -1) {
      continue;
    }
    const closeBraceIdx = codeLexerService.findMatchingDelim(tokens, openBraceIdx, "{", "}");
    if (closeBraceIdx === -1) {
      continue;
    }

    const prevToken = tokens[idx - 1]?.value ?? "";
    const prevPrevToken = tokens[idx - 2]?.value ?? "";
    const isExported =
      prevToken === "export" ||
      prevPrevToken === "export" ||
      prevToken === "public" ||
      prevPrevToken === "public" ||
      prevToken === "pub";

    const body = parseBraceClassBody(tokens, openBraceIdx, closeBraceIdx);
    found.push({
      id: toClassId(nameToken.value),
      name: nameToken.value,
      stereotype: resolveStereotype(val, prevToken, nameToken.value),
      isExported,
      attributes: body.attributes,
      methods: body.methods,
      extendsNames: findHeaderClauseNames(tokens, idx + 2, openBraceIdx, "extends"),
      implementsNames: findHeaderClauseNames(tokens, idx + 2, openBraceIdx, "implements"),
      fieldTypeNames: body.fieldTypeNames,
      methodTypeNames: body.methodTypeNames,
    });
    idx = closeBraceIdx;
  }

  return found;
};

const scanPythonSourceFile = (rawSource: string): readonly RawScannedClass[] => {
  const lines = rawSource.split(/\r?\n/);
  const found: RawScannedClass[] = [];
  let current: {
    readonly name: string;
    readonly extendsNames: readonly string[];
    readonly methods: string[];
  } | null = null;

  const flushCurrent = (): void => {
    if (current === null) {
      return;
    }
    found.push({
      id: toClassId(current.name),
      name: current.name,
      stereotype: current.name.endsWith("Service") ? "service" : "class",
      isExported: !current.name.startsWith("_"),
      attributes: [],
      methods: current.methods.slice(0, MAX_MEMBERS_PER_COMPARTMENT),
      extendsNames: current.extendsNames,
      implementsNames: [],
      fieldTypeNames: [],
      methodTypeNames: [],
    });
  };

  for (const line of lines) {
    const classMatch = PYTHON_CLASS_PATTERN.exec(line);
    if (classMatch !== null) {
      flushCurrent();
      const bases = (classMatch[2] ?? "")
        .split(",")
        .map((base) => base.trim())
        .filter((base) => /^[A-Z][A-Za-z0-9_]*$/.test(base));
      current = { name: classMatch[1] ?? "Class", extendsNames: bases, methods: [] };
      continue;
    }
    const defMatch = current !== null ? PYTHON_DEF_PATTERN.exec(line) : null;
    if (current !== null && defMatch !== null) {
      const methodName = defMatch[1] ?? "";
      if (!methodName.startsWith("__")) {
        const visibility = methodName.startsWith("_") ? "-" : "+";
        current.methods.push(`${visibility} ${methodName}()`);
      }
    }
  }
  flushCurrent();
  return found;
};

const addRelationsForNames = (
  fromId: string,
  targetNames: readonly string[],
  kind: UmlRelationKind,
  nameToId: ReadonlyMap<string, string>,
  collector: { readonly relations: UmlClassRelationSpec[]; readonly seenKeys: Set<string> },
): void => {
  for (const rawTarget of targetNames) {
    const [targetName, multiplicity] = rawTarget.split("|");
    const targetId = targetName !== undefined ? nameToId.get(targetName) : undefined;
    if (targetId === undefined || targetId === fromId) {
      continue;
    }
    if (kind === "dependency" && collector.seenKeys.has(`${fromId}->${targetId}:aggregation`)) {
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

const buildUmlRelations = (
  classes: readonly RawScannedClass[],
): readonly UmlClassRelationSpec[] => {
  const nameToId = new Map(classes.map((cls) => [cls.name, cls.id]));
  const relations: UmlClassRelationSpec[] = [];
  const collector = { relations, seenKeys: new Set<string>() };

  for (const cls of classes) {
    addRelationsForNames(cls.id, cls.extendsNames, "extends", nameToId, collector);
    addRelationsForNames(cls.id, cls.implementsNames, "implements", nameToId, collector);
    addRelationsForNames(cls.id, cls.fieldTypeNames, "aggregation", nameToId, collector);
    addRelationsForNames(cls.id, cls.methodTypeNames, "dependency", nameToId, collector);
  }

  return collector.relations;
};

const RELATION_SELECTION_WEIGHT: Readonly<Record<UmlRelationKind, number>> = {
  implements: 30,
  extends: 28,
  composition: 18,
  aggregation: 14,
  dependency: 6,
  association: 6,
  include: 6,
  extend: 6,
};

const scoreExportBonus = (
  fromCls: RawScannedClass | undefined,
  toCls: RawScannedClass | undefined,
): number => {
  let bonus = 0;
  if (fromCls?.isExported === true) {
    bonus += 12;
  }
  if (toCls?.isExported === true) {
    bonus += 12;
  }
  return bonus;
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

const prioritizeClasses = (classes: readonly RawScannedClass[]): readonly RawScannedClass[] => {
  const uniqueByName = new Map<string, RawScannedClass>();
  for (const cls of classes) {
    if (!uniqueByName.has(cls.name)) {
      uniqueByName.set(cls.name, cls);
    }
  }
  const all = [...uniqueByName.values()];
  if (all.length <= MAX_UML_CLASSES) {
    return all;
  }

  const classById = new Map(all.map((cls) => [cls.id, cls]));
  const allRelations = buildUmlRelations(all);
  const scoredRelations = [...allRelations].sort((left, right) => {
    const leftScore =
      RELATION_SELECTION_WEIGHT[left.kind] +
      scoreExportBonus(classById.get(left.from), classById.get(left.to));
    const rightScore =
      RELATION_SELECTION_WEIGHT[right.kind] +
      scoreExportBonus(classById.get(right.from), classById.get(right.to));
    return rightScore - leftScore;
  });

  const selectedIds = new Set<string>();
  const selected: RawScannedClass[] = [];
  const trySelect = (id: string): void => {
    if (selectedIds.has(id) || selected.length >= MAX_UML_CLASSES) {
      return;
    }
    const cls = classById.get(id);
    if (cls !== undefined) {
      selectedIds.add(id);
      selected.push(cls);
    }
  };

  for (const rel of scoredRelations) {
    if (selected.length >= MAX_UML_CLASSES) {
      break;
    }
    const needed = countUnselectedEndpoints(selectedIds, rel.from, rel.to);
    if (selected.length + needed <= MAX_UML_CLASSES) {
      trySelect(rel.to);
      trySelect(rel.from);
    }
  }

  if (selected.length < MAX_UML_CLASSES) {
    const priorityScore = (cls: RawScannedClass): number => {
      const exportBonus = cls.isExported ? 15 : 0;
      const stereotypeBonus =
        cls.stereotype === "interface" || cls.stereotype === "abstract" ? 8 : 4;
      const memberBonus = Math.min(6, cls.methods.length + cls.attributes.length);
      return exportBonus + stereotypeBonus + memberBonus;
    };
    const remaining = all
      .filter((cls) => !selectedIds.has(cls.id))
      .sort((left, right) => priorityScore(right) - priorityScore(left));
    for (const cls of remaining) {
      trySelect(cls.id);
    }
  }

  return selected;
};

const collectCandidateSourceRoots = async (workspaceRoot: string): Promise<readonly string[]> => {
  const candidateNames = ["src", "internal", "cmd", "app"];
  const roots: string[] = [];
  for (const dirName of candidateNames) {
    const fullPath = path.join(workspaceRoot, dirName);
    if (await filesystemPathService.pathExists(fullPath)) {
      roots.push(fullPath);
    }
  }
  return roots;
};

const scanWorkspaceUmlPages = async (
  workspaceRoot: string,
  projectName: string,
): Promise<readonly UmlClassDiagramPageSpec[]> => {
  const roots = await collectCandidateSourceRoots(workspaceRoot);
  if (roots.length === 0) {
    return [];
  }

  const allFiles: string[] = [];
  for (const root of roots) {
    const nested = await directoryTechService.collectSourceFiles(root, 4);
    for (const filePath of nested) {
      const rel = path.relative(workspaceRoot, filePath).replace(/\\/g, "/");
      if (!TEST_FILE_PATTERN.test(rel) && allFiles.length < MAX_SCAN_FILES) {
        allFiles.push(filePath);
      }
    }
  }

  const scanned: RawScannedClass[] = [];
  for (const filePath of allFiles) {
    const content = await filesystemPathService.readTextFileIfPresent(filePath);
    if (content === null) {
      continue;
    }
    if (BRACE_OOP_FILE_PATTERN.test(filePath)) {
      scanned.push(...scanBraceSourceFile(content));
    } else if (PYTHON_FILE_PATTERN.test(filePath)) {
      scanned.push(...scanPythonSourceFile(content));
    }
  }

  const selected = prioritizeClasses(scanned);
  if (selected.length === 0) {
    return [];
  }

  const classes: UmlClassNodeSpec[] = selected.map((cls) => ({
    id: cls.id,
    name: cls.name,
    stereotype: cls.stereotype,
    attributes: toNonEmptyList(cls.attributes),
    methods: toNonEmptyList(cls.methods),
  }));

  return umlClassLayoutService.partitionClassesIntoFocusedTabs(
    classes,
    buildUmlRelations(selected),
    projectName,
  );
};

class UmlSourceScannerService {
  public scanWorkspaceUmlPages(
    workspaceRoot: string,
    projectName: string,
  ): Promise<readonly UmlClassDiagramPageSpec[]> {
    return scanWorkspaceUmlPages(workspaceRoot, projectName);
  }

  public async scanWorkspaceUmlClassPage(
    workspaceRoot: string,
    projectName: string,
  ): Promise<UmlClassDiagramPageSpec | null> {
    const pages = await scanWorkspaceUmlPages(workspaceRoot, projectName);
    return pages[0] ?? null;
  }
}

export const umlSourceScannerService = new UmlSourceScannerService();
