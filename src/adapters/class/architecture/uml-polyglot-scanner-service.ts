import { umlClassFilterService } from "../../../domain/class/architecture/uml-class-filter-service.js";
import type {
  ScannedUmlClassCandidate,
  UmlClassStereotype,
} from "../../../domain/model/uml-diagram.js";
import { umlSignatureFormatterService } from "./uml-signature-formatter-service.js";

const MAX_MEMBERS_PER_COMPARTMENT = 6;
const PYTHON_CLASS_PATTERN = /^class\s+([A-Z][A-Za-z0-9_]*)\s*(?:\(([^)]*)\))?\s*:/;
const PYTHON_DEF_PATTERN = /^\s{2,}def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/;
const GO_TYPE_DECL_PATTERN = /^type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(struct|interface)\s*\{/;
const GO_RECEIVER_METHOD_PATTERN =
  /^func\s*\(\s*[A-Za-z_][A-Za-z0-9_]*\s+\*?([A-Za-z_][A-Za-z0-9_]*)\s*\)\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)(.*)$/;
const GO_EMBEDDED_FIELD_PATTERN = /^\*?([A-Z][A-Za-z0-9_]*)(?:\s+`[^`]*`)?$/;
const GO_NAMED_FIELD_PATTERN =
  /^([A-Za-z_][A-Za-z0-9_]*)\s+(\[\]\*?|map\[[^\]]+\]\*?|\*?)([A-Za-z0-9_.]+)/;
const GO_INTERFACE_METHOD_PATTERN = /^([A-Z][A-Za-z0-9_]*)\s*\(([^)]*)\)(.*)$/;

interface MutableGoTypeRecord {
  readonly name: string;
  readonly stereotype: UmlClassStereotype;
  readonly isGoStruct: boolean;
  readonly isExported: boolean;
  readonly relativeFilePath: string;
  readonly attributes: string[];
  readonly methods: string[];
  readonly publicMethodNames: string[];
  readonly compositionNames: string[];
  readonly fieldTypeNames: string[];
  readonly methodTypeNames: string[];
}

const toClassId = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");

const parseGoStructFieldLine = (trimmed: string, record: MutableGoTypeRecord): void => {
  const embeddedMatch = GO_EMBEDDED_FIELD_PATTERN.exec(trimmed);
  if (embeddedMatch?.[1] !== undefined) {
    record.compositionNames.push(embeddedMatch[1]);
    return;
  }
  const namedMatch = GO_NAMED_FIELD_PATTERN.exec(trimmed);
  if (namedMatch === null) {
    return;
  }
  const fieldName = namedMatch[1] ?? "";
  const qualifier = namedMatch[2] ?? "";
  const rawType = namedMatch[3] ?? "";
  const baseType = rawType.includes(".") ? (rawType.split(".").pop() ?? rawType) : rawType;
  if (record.attributes.length < MAX_MEMBERS_PER_COMPARTMENT) {
    record.attributes.push(
      `${/^[A-Z]/.test(fieldName) ? "+" : "-"} ${fieldName}: ${qualifier}${baseType}`,
    );
  }
  if (/^[A-Z][A-Za-z0-9_]*$/.test(baseType)) {
    const isSlice = qualifier.startsWith("[]") || qualifier.startsWith("map[");
    record.fieldTypeNames.push(isSlice ? `${baseType}|1..*` : `${baseType}|1`);
  }
};

const parseGoInterfaceLine = (trimmed: string, record: MutableGoTypeRecord): void => {
  const methodMatch = GO_INTERFACE_METHOD_PATTERN.exec(trimmed);
  if (methodMatch === null) {
    return;
  }
  const methodName = methodMatch[1] ?? "";
  if (!umlClassFilterService.isBoilerplateMethodName(methodName)) {
    record.methods.push(
      umlSignatureFormatterService.formatGoMethodSignature(
        "+",
        methodName,
        methodMatch[2] ?? "",
        methodMatch[3] ?? "",
      ),
    );
    record.publicMethodNames.push(methodName);
  }
  record.methodTypeNames.push(
    ...(`${methodMatch[2] ?? ""} ${methodMatch[3] ?? ""}`.match(/\b[A-Z][A-Za-z0-9_]*\b/g) ?? []),
  );
};

const handleGoTypeDeclaration = (
  trimmed: string,
  relativeFilePath: string,
  byName: Map<string, MutableGoTypeRecord>,
): MutableGoTypeRecord | null => {
  const typeMatch = GO_TYPE_DECL_PATTERN.exec(trimmed);
  if (typeMatch === null) {
    return null;
  }
  const name = typeMatch[1] ?? "";
  const kind = typeMatch[2] ?? "struct";
  const record: MutableGoTypeRecord = {
    name,
    stereotype: kind === "interface" ? "interface" : "class",
    isGoStruct: kind === "struct",
    isExported: /^[A-Z]/.test(name),
    relativeFilePath,
    attributes: [],
    methods: [],
    publicMethodNames: [],
    compositionNames: [],
    fieldTypeNames: [],
    methodTypeNames: [],
  };
  byName.set(name, record);
  const inlineBody = trimmed.slice(trimmed.indexOf("{") + 1);
  if (!inlineBody.includes("}")) {
    return record;
  }
  const inner = inlineBody.slice(0, inlineBody.indexOf("}")).trim();
  if (inner.length > 0 && record.isGoStruct) {
    parseGoStructFieldLine(inner, record);
  }
  return null;
};

const handleGoReceiverMethod = (
  trimmed: string,
  byName: ReadonlyMap<string, MutableGoTypeRecord>,
): void => {
  const receiverMatch = GO_RECEIVER_METHOD_PATTERN.exec(trimmed);
  if (receiverMatch === null) {
    return;
  }
  const owner = byName.get(receiverMatch[1] ?? "");
  const methodName = receiverMatch[2] ?? "";
  if (owner === undefined || umlClassFilterService.isBoilerplateMethodName(methodName)) {
    return;
  }
  const isPublic = /^[A-Z]/.test(methodName);
  owner.methods.push(
    umlSignatureFormatterService.formatGoMethodSignature(
      isPublic ? "+" : "-",
      methodName,
      receiverMatch[3] ?? "",
      receiverMatch[4] ?? "",
    ),
  );
  if (isPublic) {
    owner.publicMethodNames.push(methodName);
  }
  owner.methodTypeNames.push(
    ...(`${receiverMatch[3] ?? ""} ${receiverMatch[4] ?? ""}`.match(/\b[A-Z][A-Za-z0-9_]*\b/g) ??
      []),
  );
};

const scanGoSourceFile = (
  rawSource: string,
  relativeFilePath: string,
): readonly ScannedUmlClassCandidate[] => {
  const byName = new Map<string, MutableGoTypeRecord>();
  let activeRecord: MutableGoTypeRecord | null = null;
  for (const rawLine of rawSource.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith("//")) {
      continue;
    }
    if (activeRecord !== null) {
      if (trimmed === "}") {
        activeRecord = null;
      } else if (activeRecord.isGoStruct) {
        parseGoStructFieldLine(trimmed, activeRecord);
      } else {
        parseGoInterfaceLine(trimmed, activeRecord);
      }
      continue;
    }
    activeRecord = handleGoTypeDeclaration(trimmed, relativeFilePath, byName);
    if (activeRecord === null) {
      handleGoReceiverMethod(trimmed, byName);
    }
  }
  return [...byName.values()].map((record) => ({
    id: toClassId(record.name),
    name: record.name,
    stereotype: record.stereotype,
    isExported: record.isExported,
    isGoStruct: record.isGoStruct,
    relativeFilePath: record.relativeFilePath,
    attributes: record.attributes,
    methods: umlClassFilterService.selectSpecificationMethods(
      record.methods,
      MAX_MEMBERS_PER_COMPARTMENT,
    ),
    publicMethodNames: record.publicMethodNames,
    compositionNames: record.compositionNames,
    extendsNames: [],
    implementsNames: [],
    fieldTypeNames: record.fieldTypeNames,
    methodTypeNames: record.methodTypeNames,
  }));
};

const scanPythonSourceFile = (
  rawSource: string,
  relativeFilePath: string,
): readonly ScannedUmlClassCandidate[] => {
  const found: ScannedUmlClassCandidate[] = [];
  let current: {
    readonly name: string;
    readonly extendsNames: readonly string[];
    readonly methods: string[];
    readonly publicMethodNames: string[];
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
      relativeFilePath,
      attributes: [],
      methods: umlClassFilterService.selectSpecificationMethods(
        current.methods,
        MAX_MEMBERS_PER_COMPARTMENT,
      ),
      publicMethodNames: current.publicMethodNames,
      compositionNames: [],
      extendsNames: current.extendsNames,
      implementsNames: [],
      fieldTypeNames: [],
      methodTypeNames: [],
    });
  };

  for (const line of rawSource.split(/\r?\n/)) {
    const classMatch = PYTHON_CLASS_PATTERN.exec(line);
    if (classMatch !== null) {
      flushCurrent();
      const bases = (classMatch[2] ?? "")
        .split(",")
        .map((base) => base.trim())
        .filter((base) => /^[A-Z][A-Za-z0-9_]*$/.test(base));
      current = {
        name: classMatch[1] ?? "Class",
        extendsNames: bases,
        methods: [],
        publicMethodNames: [],
      };
      continue;
    }
    const defMatch = current !== null ? PYTHON_DEF_PATTERN.exec(line) : null;
    if (current !== null && defMatch !== null) {
      const methodName = defMatch[1] ?? "";
      if (
        !methodName.startsWith("__") &&
        !umlClassFilterService.isBoilerplateMethodName(methodName)
      ) {
        const isPrivate = methodName.startsWith("_");
        current.methods.push(`${isPrivate ? "-" : "+"} ${methodName}()`);
        if (!isPrivate) {
          current.publicMethodNames.push(methodName);
        }
      }
    }
  }
  flushCurrent();
  return found;
};

const TS_CONST_TUPLE_PATTERN = /const\s+([A-Z][A-Z0-9_]*)\s*=\s*\[([^\]]{1,600})\]\s*as\s+const/g;
const TS_TYPEOF_INDEX_PATTERN = /^\(\s*typeof\s+([A-Z][A-Z0-9_]*)\s*\)\s*\[\s*number\s*\]$/;
const QUOTED_STRING_LITERAL_PATTERN = /^["']([^"'\r\n]{1,48})["']$/;

const extractQuotedLiterals = (rawList: string): readonly string[] => {
  const values: string[] = [];
  for (const part of rawList.split(",")) {
    const match = QUOTED_STRING_LITERAL_PATTERN.exec(part.trim());
    if (match?.[1] !== undefined) {
      values.push(match[1]);
    }
  }
  return values;
};

const collectConstTupleLiterals = (rawSource: string): ReadonlyMap<string, readonly string[]> => {
  const tuples = new Map<string, readonly string[]>();
  TS_CONST_TUPLE_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = TS_CONST_TUPLE_PATTERN.exec(rawSource);
  while (match !== null) {
    const constName = match[1] ?? "";
    const values = extractQuotedLiterals(match[2] ?? "");
    if (constName.length > 0 && values.length >= 2) {
      tuples.set(constName, values);
    }
    match = TS_CONST_TUPLE_PATTERN.exec(rawSource);
  }
  return tuples;
};

const parseStringUnionValues = (
  rhs: string,
  constTuples: ReadonlyMap<string, readonly string[]>,
): readonly string[] => {
  const trimmed = rhs.trim();
  const typeofMatch = TS_TYPEOF_INDEX_PATTERN.exec(trimmed);
  if (typeofMatch?.[1] !== undefined) {
    return constTuples.get(typeofMatch[1]) ?? [];
  }
  const parts = trimmed
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length < 2) {
    return [];
  }
  const literals: string[] = [];
  for (const part of parts) {
    const match = QUOTED_STRING_LITERAL_PATTERN.exec(part);
    if (match?.[1] === undefined) {
      return [];
    }
    literals.push(match[1]);
  }
  return literals;
};

const scanTypeScriptUnionEnums = (
  rawSource: string,
  relativeFilePath: string,
): readonly ScannedUmlClassCandidate[] => {
  const constTuples = collectConstTupleLiterals(rawSource);
  const found: ScannedUmlClassCandidate[] = [];
  const prefix = "export type ";
  let cursor = rawSource.indexOf(prefix);

  while (cursor !== -1) {
    const semiIdx = rawSource.indexOf(";", cursor + prefix.length);
    if (semiIdx === -1 || semiIdx - cursor > 420) {
      cursor = rawSource.indexOf(prefix, cursor + prefix.length);
      continue;
    }
    const stmt = rawSource.slice(cursor + prefix.length, semiIdx);
    const eqIdx = stmt.indexOf("=");
    if (eqIdx !== -1) {
      const typeName = stmt.slice(0, eqIdx).trim();
      if (/^[A-Z][A-Za-z0-9_]*$/.test(typeName)) {
        const values = parseStringUnionValues(stmt.slice(eqIdx + 1), constTuples);
        if (values.length >= 2) {
          found.push({
            id: toClassId(typeName),
            name: typeName,
            stereotype: "enum",
            isExported: true,
            relativeFilePath,
            attributes: values.slice(0, MAX_MEMBERS_PER_COMPARTMENT).map((val) => `+ ${val}`),
            methods: [],
            publicMethodNames: [],
            compositionNames: [],
            extendsNames: [],
            implementsNames: [],
            fieldTypeNames: [],
            methodTypeNames: [],
          });
        }
      }
    }
    cursor = rawSource.indexOf(prefix, semiIdx + 1);
  }

  return found;
};

class UmlPolyglotScannerService {
  public scanGoSourceFile(
    rawSource: string,
    relativeFilePath: string,
  ): readonly ScannedUmlClassCandidate[] {
    return scanGoSourceFile(rawSource, relativeFilePath);
  }

  public scanPythonSourceFile(
    rawSource: string,
    relativeFilePath: string,
  ): readonly ScannedUmlClassCandidate[] {
    return scanPythonSourceFile(rawSource, relativeFilePath);
  }

  public scanTypeScriptUnionEnums(
    rawSource: string,
    relativeFilePath: string,
  ): readonly ScannedUmlClassCandidate[] {
    return scanTypeScriptUnionEnums(rawSource, relativeFilePath);
  }
}

export const umlPolyglotScannerService = new UmlPolyglotScannerService();
