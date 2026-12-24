import path from "node:path";
import { codeLexerService } from "../../../domain/class/foundation/code-lexer-service.js";
import { umlClassFilterService } from "../../../domain/class/architecture/uml-class-filter-service.js";
import { umlClassLayoutService } from "../../../domain/class/architecture/uml-class-layout-service.js";
import type { LexicalToken } from "../../../domain/model/code-scan.js";
import type {
  ScannedUmlClassCandidate,
  UmlClassDiagramPageSpec,
  UmlClassNodeSpec,
  UmlClassStereotype,
} from "../../../domain/model/uml-diagram.js";
import { directoryTechService } from "./directory-tech-service.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";
import { umlPolyglotScannerService } from "./uml-polyglot-scanner-service.js";

const MAX_SCAN_FILES = 240;
const MAX_UML_CLASSES = 28;
const MAX_MEMBERS_PER_COMPARTMENT = 6;
const BRACE_OOP_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|java|kt|cs|rs)$/i;
const GO_FILE_PATTERN = /\.go$/i;
const PYTHON_FILE_PATTERN = /\.py$/i;
const TEST_FILE_PATTERN = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[A-Za-z0-9]+$/i;
const DATA_MODEL_PATH_PATTERN = /(?:^|\/)models?\//i;
const SINGLETON_SERVICE_IDENTIFIER_PATTERN = /^[a-z][A-Za-z0-9]*Service$/;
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
const COLLECTION_TYPE_PATTERN =
  /\[\s*\]|\b(?:Array|ReadonlyArray|Set|ReadonlySet|Map|ReadonlyMap|List)\s*</;

interface ParsedBodyAccumulator {
  readonly attributes: string[];
  readonly methods: string[];
  readonly publicMethodNames: string[];
  readonly fieldTypeNames: string[];
  readonly methodTypeNames: string[];
}

const toNonEmptyList = (items: readonly string[]): readonly string[] | undefined =>
  items.length > 0 ? items : undefined;

const toClassId = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");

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

const findTypeAnnotationEnd = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  limitIndex: number,
): number => {
  let angleDepth = 0;
  let parenDepth = 0;
  for (let idx = startIndex; idx < limitIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    const nextVal = tokens[idx + 1]?.value ?? "";
    if (val === "<") {
      angleDepth += 1;
    } else if (val === ">" && angleDepth > 0) {
      angleDepth -= 1;
    } else if (val === "(") {
      parenDepth += 1;
    } else if (val === ")" && parenDepth > 0) {
      parenDepth -= 1;
    } else if (angleDepth === 0 && parenDepth === 0 && val === "=" && nextVal !== ">") {
      return idx;
    }
  }
  return limitIndex;
};

const formatCleanFieldType = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  endIndex: number,
): string => {
  const typeEnd = findTypeAnnotationEnd(tokens, startIndex, endIndex);
  if (typeEnd <= startIndex || (tokens[startIndex]?.value ?? "") === "(") {
    return "";
  }
  return tokens
    .slice(startIndex, Math.min(typeEnd, startIndex + 8))
    .map((token) => token.value)
    .join(" ")
    .replace(/\s+([,<>():;\]])/g, "$1")
    .replace(/([(<[])\s+/g, "$1")
    .replace(/<(?:readonly\s+)?([^<>]+)>/g, "[$1]")
    .replace(/</g, "[")
    .replace(/>/g, "]")
    .trim();
};

const findStatementEnd = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  limitIndex: number,
): number => {
  for (let idx = startIndex; idx < limitIndex; idx += 1) {
    const val = tokens[idx]?.value;
    if (val === ";") {
      return idx + 1;
    }
    if (val === "{") {
      const closeIdx = codeLexerService.findMatchingDelim(tokens, idx, "{", "}");
      return closeIdx !== -1 ? closeIdx + 1 : limitIndex;
    }
  }
  return limitIndex;
};

const isReturnTypeObjectLiteral = (
  tokens: readonly LexicalToken[],
  closeIdx: number,
  angleDepth: number,
  hasReturnColon: boolean,
): boolean => {
  if (angleDepth > 0) {
    return true;
  }
  if (!hasReturnColon) {
    return false;
  }
  const nextVal = tokens[closeIdx + 1]?.value ?? "";
  return (
    nextVal === "|" || nextVal === "&" || nextVal === ">" || nextVal === ";" || nextVal === "["
  );
};

const findMethodEnd = (
  tokens: readonly LexicalToken[],
  startIndex: number,
  limitIndex: number,
): number => {
  const hasReturnColon = tokens[startIndex]?.value === ":";
  let angleDepth = 0;
  for (let idx = startIndex; idx < limitIndex; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    const prevVal = tokens[idx - 1]?.value ?? "";
    if (val === "<") {
      angleDepth += 1;
    } else if (val === ">" && prevVal !== "=" && angleDepth > 0) {
      angleDepth -= 1;
    } else if (val === ";" && angleDepth === 0) {
      return idx + 1;
    } else if (val === "{") {
      const closeIdx = codeLexerService.findMatchingDelim(tokens, idx, "{", "}");
      if (closeIdx === -1) {
        return limitIndex;
      }
      if (!isReturnTypeObjectLiteral(tokens, closeIdx, angleDepth, hasReturnColon)) {
        return closeIdx + 1;
      }
      idx = closeIdx;
    }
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
  const nextAfter = findMethodEnd(
    tokens,
    closeParenIdx !== -1 ? closeParenIdx + 1 : cursor + 1,
    closeBraceIdx,
  );
  if (!umlClassFilterService.isBoilerplateMethodName(nameValue)) {
    acc.methods.push(`${visibility} ${nameValue}()`);
    if (visibility !== "-") {
      acc.publicMethodNames.push(nameValue);
    }
  }
  if (closeParenIdx !== -1) {
    acc.methodTypeNames.push(...collectTypeIdentifiers(tokens, parenIdx, nextAfter));
  }
  return nextAfter;
};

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
  if (tokens[colonIdx]?.value === ":") {
    const rawSlice = tokens
      .slice(colonIdx + 1, Math.min(nextAfter - 1, colonIdx + 9))
      .map((token) => token.value)
      .join(" ");
    const cleanType = formatCleanFieldType(tokens, colonIdx + 1, nextAfter - 1);
    if (acc.attributes.length < MAX_MEMBERS_PER_COMPARTMENT && cleanType.length > 0) {
      acc.attributes.push(`${visibility} ${nameValue}: ${cleanType}`);
    }
    const isCollection = COLLECTION_TYPE_PATTERN.test(rawSlice);
    for (const typeName of collectTypeIdentifiers(tokens, colonIdx, nextAfter)) {
      acc.fieldTypeNames.push(isCollection ? `${typeName}|1..*` : `${typeName}|1`);
    }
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
    publicMethodNames: [],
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
  isDataModelInterface: boolean,
): UmlClassStereotype => {
  if (keyword === "interface") {
    return isDataModelInterface ? "value-object" : "interface";
  }
  if (keyword === "trait") {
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

const collectSingletonServiceTargets = (
  tokens: readonly LexicalToken[],
  openBraceIdx: number,
  closeBraceIdx: number,
  ownClassName: string,
): readonly string[] => {
  const targets: string[] = [];
  for (let idx = openBraceIdx + 1; idx < closeBraceIdx - 1; idx += 1) {
    const token = tokens[idx];
    if (
      token?.kind === "word" &&
      tokens[idx + 1]?.value === "." &&
      SINGLETON_SERVICE_IDENTIFIER_PATTERN.test(token.value)
    ) {
      const targetName = `${(token.value[0] ?? "").toUpperCase()}${token.value.slice(1)}`;
      if (targetName !== ownClassName) {
        targets.push(targetName);
      }
    }
  }
  return targets;
};

const isBraceDeclExported = (tokens: readonly LexicalToken[], idx: number): boolean => {
  const prev = tokens[idx - 1]?.value ?? "";
  const prevPrev = tokens[idx - 2]?.value ?? "";
  return (
    prev === "export" ||
    prevPrev === "export" ||
    prev === "public" ||
    prevPrev === "public" ||
    prev === "pub"
  );
};

const scanBraceSourceFile = (
  rawSource: string,
  relativeFilePath: string,
): readonly ScannedUmlClassCandidate[] => {
  const tokens = codeLexerService.tokenize(codeLexerService.maskCodeSource(rawSource));
  const found: ScannedUmlClassCandidate[] = [];
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const val = tokens[idx]?.value ?? "";
    if (
      val !== "class" &&
      val !== "interface" &&
      val !== "enum" &&
      val !== "struct" &&
      val !== "trait"
    ) {
      continue;
    }
    const nameToken = tokens[idx + 1];
    if (nameToken === undefined || !/^[A-Z][A-Za-z0-9_]*$/.test(nameToken.value)) {
      continue;
    }
    const openBraceIdx = tokens.findIndex(
      (tok, pos) => pos > idx + 1 && pos < idx + 28 && tok.value === "{",
    );
    const closeBraceIdx =
      openBraceIdx !== -1 ? codeLexerService.findMatchingDelim(tokens, openBraceIdx, "{", "}") : -1;
    if (openBraceIdx === -1 || closeBraceIdx === -1) {
      continue;
    }
    const body = parseBraceClassBody(tokens, openBraceIdx, closeBraceIdx);
    const extendsNames = findHeaderClauseNames(tokens, idx + 2, openBraceIdx, "extends");
    const isDataModelInterface =
      val === "interface" &&
      body.publicMethodNames.length === 0 &&
      (DATA_MODEL_PATH_PATTERN.test(relativeFilePath) || extendsNames.length === 0);
    const singletonTargets = collectSingletonServiceTargets(
      tokens,
      openBraceIdx,
      closeBraceIdx,
      nameToken.value,
    );
    found.push({
      id: toClassId(nameToken.value),
      name: nameToken.value,
      stereotype: resolveStereotype(
        val,
        tokens[idx - 1]?.value ?? "",
        nameToken.value,
        isDataModelInterface,
      ),
      isExported: isBraceDeclExported(tokens, idx),
      relativeFilePath,
      attributes: body.attributes,
      methods: umlClassFilterService.selectSpecificationMethods(
        body.methods,
        MAX_MEMBERS_PER_COMPARTMENT,
      ),
      publicMethodNames: body.publicMethodNames,
      compositionNames: [],
      extendsNames,
      implementsNames: findHeaderClauseNames(tokens, idx + 2, openBraceIdx, "implements"),
      fieldTypeNames: body.fieldTypeNames,
      methodTypeNames: [...body.methodTypeNames, ...singletonTargets],
    });
    idx = closeBraceIdx;
  }
  return found;
};

const collectCandidateSourceFiles = async (workspaceRoot: string): Promise<readonly string[]> => {
  const allFiles: string[] = [];
  for (const dirName of ["src", "internal", "cmd", "app"]) {
    const fullPath = path.join(workspaceRoot, dirName);
    if (!(await filesystemPathService.pathExists(fullPath))) {
      continue;
    }
    for (const filePath of await directoryTechService.collectSourceFiles(fullPath, 4)) {
      const rel = path.relative(workspaceRoot, filePath).replace(/\\/g, "/");
      if (!TEST_FILE_PATTERN.test(rel) && allFiles.length < MAX_SCAN_FILES) {
        allFiles.push(filePath);
      }
    }
  }
  return allFiles;
};

const scanSingleSourceFile = (
  filePath: string,
  content: string,
  rel: string,
): readonly ScannedUmlClassCandidate[] => {
  if (/\.(?:ts|tsx)$/i.test(filePath)) {
    return [
      ...scanBraceSourceFile(content, rel),
      ...umlPolyglotScannerService.scanTypeScriptUnionEnums(content, rel),
    ];
  }
  if (BRACE_OOP_FILE_PATTERN.test(filePath)) {
    return scanBraceSourceFile(content, rel);
  }
  if (GO_FILE_PATTERN.test(filePath)) {
    return umlPolyglotScannerService.scanGoSourceFile(content, rel);
  }
  return PYTHON_FILE_PATTERN.test(filePath)
    ? umlPolyglotScannerService.scanPythonSourceFile(content, rel)
    : [];
};

const scanWorkspaceUmlPages = async (
  workspaceRoot: string,
  projectName: string,
): Promise<readonly UmlClassDiagramPageSpec[]> => {
  const allFiles = await collectCandidateSourceFiles(workspaceRoot);
  const scanned: ScannedUmlClassCandidate[] = [];
  for (const filePath of allFiles) {
    const content = await filesystemPathService.readTextFileIfPresent(filePath);
    if (content !== null) {
      const rel = path.relative(workspaceRoot, filePath).replace(/\\/g, "/");
      scanned.push(...scanSingleSourceFile(filePath, content, rel));
    }
  }
  const selected = umlClassFilterService.prioritizeClasses(scanned, MAX_UML_CLASSES);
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
    umlClassFilterService.buildRelations(selected),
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
