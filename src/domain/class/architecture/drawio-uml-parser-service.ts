import {
  UML_CLASS_STEREOTYPES,
  UML_RELATION_KINDS,
  UML_SEQUENCE_MESSAGE_KINDS,
  UML_SEQUENCE_PARTICIPANT_KINDS,
  UML_STATE_NODE_KINDS,
  type RawMxCell,
  type UmlActorSpec,
  type UmlClassDiagramPageSpec,
  type UmlClassNodeSpec,
  type UmlClassRelationSpec,
  type UmlClassStereotype,
  type UmlDiagramPageSpec,
  type UmlRelationKind,
  type UmlSequenceDiagramPageSpec,
  type UmlSequenceMessageKind,
  type UmlSequenceMessageSpec,
  type UmlSequenceParticipantKind,
  type UmlSequenceParticipantSpec,
  type UmlStateDiagramPageSpec,
  type UmlStateNodeKind,
  type UmlStateNodeSpec,
  type UmlStateTransitionSpec,
  type UmlUseCaseDiagramPageSpec,
  type UmlUseCaseLinkKind,
  type UmlUseCaseLinkSpec,
  type UmlUseCaseNodeSpec,
} from "../../model/uml-diagram.js";
import { mxCellXmlService } from "./mx-cell-xml-service.js";
import { xmlTextService } from "../foundation/xml-text-service.js";

const STEREOTYPE_SET: ReadonlySet<string> = new Set(UML_CLASS_STEREOTYPES);
const RELATION_SET: ReadonlySet<string> = new Set(UML_RELATION_KINDS);
const PARTICIPANT_KIND_SET: ReadonlySet<string> = new Set(UML_SEQUENCE_PARTICIPANT_KINDS);
const MESSAGE_KIND_SET: ReadonlySet<string> = new Set(UML_SEQUENCE_MESSAGE_KINDS);
const STATE_KIND_SET: ReadonlySet<string> = new Set(UML_STATE_NODE_KINDS);
const SEQ_NUMBER_PREFIX_PATTERN = /^\d+:\s*/;
const BR_SPLIT_PATTERN = /<br\s*\/?>/i;
const HR_SPLIT_PATTERN = /<hr\b[^>]*\/?>/i;
const PARAGRAPH_BREAK_PATTERN = /<\/p>\s*<p\b[^>]*>|<\/?p\b[^>]*>/gi;
const ITALIC_TAG_PATTERN = /<(?:i|em)\b[^>]*>/i;

const UML_25_STEREOTYPE_ALIASES: Readonly<Record<string, UmlClassStereotype>> = {
  class: "class",
  interface: "interface",
  abstract: "abstract",
  enum: "enum",
  enumeration: "enum",
  service: "service",
  component: "service",
  "value-object": "value-object",
  datatype: "value-object",
  "data-type": "value-object",
  primitive: "value-object",
  record: "value-object",
};

const toNonEmptyList = (items: readonly string[]): readonly string[] | undefined => {
  return items.length > 0 ? items : undefined;
};

const splitDecodedHtmlLines = (decodedHtml: string): readonly string[] => {
  return decodedHtml
    .replace(/&lt;&lt;/g, "«")
    .replace(/&gt;&gt;/g, "»")
    .replace(/&lt;/g, "\uE000")
    .replace(/&gt;/g, "\uE001")
    .replace(PARAGRAPH_BREAK_PATTERN, "<br>")
    .split(BR_SPLIT_PATTERN)
    .map((line) =>
      xmlTextService
        .stripHtmlTagsToText(line)
        .replace(/\uE000/g, "<")
        .replace(/\uE001/g, ">")
        .trim(),
    )
    .filter((line) => line.length > 0);
};

const splitHtmlLines = (rawXmlValue: string): readonly string[] => {
  return splitDecodedHtmlLines(xmlTextService.unescapeXmlOnce(rawXmlValue));
};

const hasItalicClassifierStyle = (style: string, rawHeaderHtml: string): boolean => {
  const fontStyleRaw = mxCellXmlService.readStyleProperty(style, "fontStyle");
  const fontStyleBits = fontStyleRaw !== undefined ? Number(fontStyleRaw) : 0;
  if (Number.isFinite(fontStyleBits) && (fontStyleBits & 2) === 2) {
    return true;
  }
  return ITALIC_TAG_PATTERN.test(xmlTextService.unescapeXmlOnce(rawHeaderHtml));
};

const parseClassStereotype = (
  style: string,
  rawHeaderHtml: string,
  headerLines: readonly string[],
): { readonly name: string; readonly stereotype: UmlClassStereotype } => {
  const styleStereo = mxCellXmlService.readStyleProperty(style, "ximStereotype");
  const validStyleStereo =
    styleStereo !== undefined && STEREOTYPE_SET.has(styleStereo)
      ? (UML_CLASS_STEREOTYPES.find((item) => item === styleStereo) ?? "class")
      : undefined;

  const firstLine = headerLines[0] ?? "";
  const isGuillemetStereo = firstLine.startsWith("«") && firstLine.endsWith("»");
  const isAngleStereo = firstLine.startsWith("<<") && firstLine.endsWith(">>");
  if (isGuillemetStereo || isAngleStereo) {
    const rawInner = isGuillemetStereo ? firstLine.slice(1, -1) : firstLine.slice(2, -2);
    const inner = rawInner.trim().toLowerCase();
    const matched = UML_25_STEREOTYPE_ALIASES[inner];
    return {
      name: headerLines[1] ?? firstLine,
      stereotype: validStyleStereo ?? matched ?? "class",
    };
  }
  const inferred = hasItalicClassifierStyle(style, rawHeaderHtml) ? "abstract" : "class";
  return { name: firstLine, stereotype: validStyleStereo ?? inferred };
};

const inferRelationFromStyle = (lowerStyle: string): UmlRelationKind => {
  if (lowerStyle.includes("startarrow=diamond")) {
    return lowerStyle.includes("startfill=1") ? "composition" : "aggregation";
  }
  if (lowerStyle.includes("endarrow=block") && lowerStyle.includes("endfill=0")) {
    return lowerStyle.includes("dashed=1") ? "implements" : "extends";
  }
  return lowerStyle.includes("dashed=1") ? "dependency" : "association";
};

const inferUmlRelationKind = (style: string, label: string): UmlRelationKind => {
  const explicit = mxCellXmlService.readStyleProperty(style, "ximRel");
  if (explicit !== undefined && RELATION_SET.has(explicit)) {
    return UML_RELATION_KINDS.find((item) => item === explicit) ?? "association";
  }
  const lowerLabel = label.toLowerCase();
  if (lowerLabel.includes("<<include>>")) {
    return "include";
  }
  if (lowerLabel.includes("<<extend>>")) {
    return "extend";
  }
  return inferRelationFromStyle(style.toLowerCase());
};

const parseClassCompartments = (
  children: readonly RawMxCell[],
): { readonly attributes: readonly string[]; readonly methods: readonly string[] } => {
  const attributes: string[] = [];
  const methods: string[] = [];

  for (const child of children) {
    const compartment = mxCellXmlService.readStyleProperty(child.style, "ximCompartment");
    if (compartment === "divider" || child.style.startsWith("line;")) {
      continue;
    }
    const lines = splitHtmlLines(child.rawValue);
    const isMethods =
      compartment === "methods" || (compartment !== "attributes" && attributes.length > 0);
    if (isMethods) {
      methods.push(...lines);
    } else {
      attributes.push(...lines);
    }
  }

  return { attributes, methods };
};

const isSingleCellHtmlUmlClass = (cell: RawMxCell): boolean => {
  if (cell.parent !== "1") {
    return false;
  }
  const decoded = xmlTextService.unescapeXmlOnce(cell.rawValue);
  return HR_SPLIT_PATTERN.test(decoded);
};

const isUmlClassVertexCell = (cell: RawMxCell): boolean => {
  const ximUml = mxCellXmlService.readStyleProperty(cell.style, "ximUml");
  const lowerStyle = cell.style.toLowerCase();
  return (
    ximUml === "class" ||
    lowerStyle.includes("childlayout=stacklayout") ||
    lowerStyle.includes("shape=mxgraph.uml25.") ||
    isSingleCellHtmlUmlClass(cell)
  );
};

const parseSingleCellHtmlClass = (
  classCell: RawMxCell,
): {
  readonly headerHtml: string;
  readonly headerLines: readonly string[];
  readonly attributes: readonly string[];
  readonly methods: readonly string[];
} => {
  const decoded = xmlTextService.unescapeXmlOnce(classCell.rawValue);
  const sections = decoded.split(HR_SPLIT_PATTERN);
  const headerHtml = sections[0] ?? "";
  const attrHtml = sections[1] ?? "";
  const methodHtml = sections[2] ?? "";
  return {
    headerHtml,
    headerLines: splitDecodedHtmlLines(headerHtml),
    attributes: splitDecodedHtmlLines(attrHtml),
    methods: splitDecodedHtmlLines(methodHtml),
  };
};

const parseUmlClassTab = (
  tabId: string,
  tabName: string,
  vertexCells: readonly RawMxCell[],
  edgeCells: readonly RawMxCell[],
  edgeChildLabels: ReadonlyMap<string, string>,
): UmlClassDiagramPageSpec => {
  const classCells = vertexCells.filter(isUmlClassVertexCell);
  const classIdSet = new Set(classCells.map((cell) => cell.id));
  const classes: UmlClassNodeSpec[] = classCells.map((classCell) => {
    const children = vertexCells.filter((cell) => cell.parent === classCell.id);
    if (children.length === 0 && isSingleCellHtmlUmlClass(classCell)) {
      const htmlBox = parseSingleCellHtmlClass(classCell);
      const { name, stereotype } = parseClassStereotype(
        classCell.style,
        htmlBox.headerHtml,
        htmlBox.headerLines,
      );
      return {
        id: classCell.id,
        name: name.length > 0 ? name : classCell.id,
        stereotype,
        attributes: toNonEmptyList(htmlBox.attributes),
        methods: toNonEmptyList(htmlBox.methods),
      };
    }
    const headerLines = splitHtmlLines(classCell.rawValue);
    const { name, stereotype } = parseClassStereotype(
      classCell.style,
      classCell.rawValue,
      headerLines,
    );
    const { attributes, methods } = parseClassCompartments(children);
    const resolvedName = name.length > 0 ? name : classCell.id;
    return {
      id: classCell.id,
      name: resolvedName,
      stereotype,
      attributes: toNonEmptyList(attributes),
      methods: toNonEmptyList(methods),
    };
  });

  const relations: UmlClassRelationSpec[] = [];
  for (const edge of edgeCells) {
    if (!classIdSet.has(edge.source) || !classIdSet.has(edge.target)) {
      continue;
    }
    const labelText = edge.value.length > 0 ? edge.value : (edgeChildLabels.get(edge.id) ?? "");
    relations.push({
      from: edge.source,
      to: edge.target,
      kind: inferUmlRelationKind(edge.style, labelText),
      label: labelText.length > 0 ? labelText : undefined,
    });
  }

  return { diagramKind: "uml-class", id: tabId, title: tabName, classes, relations };
};

const resolveParticipantKind = (style: string): UmlSequenceParticipantKind => {
  const explicitKind = mxCellXmlService.readStyleProperty(style, "ximParticipantKind");
  if (explicitKind !== undefined && PARTICIPANT_KIND_SET.has(explicitKind)) {
    return UML_SEQUENCE_PARTICIPANT_KINDS.find((item) => item === explicitKind) ?? "participant";
  }
  return style.toLowerCase().includes("participant=umlactor") ? "actor" : "participant";
};

const resolveMessageKind = (style: string): UmlSequenceMessageKind => {
  const explicitMsgKind = mxCellXmlService.readStyleProperty(style, "ximMsgKind");
  if (explicitMsgKind !== undefined && MESSAGE_KIND_SET.has(explicitMsgKind)) {
    return UML_SEQUENCE_MESSAGE_KINDS.find((item) => item === explicitMsgKind) ?? "sync";
  }
  return style.toLowerCase().includes("dashed=1") ? "return" : "sync";
};

const parseUmlSequenceTab = (
  tabId: string,
  tabName: string,
  vertexCells: readonly RawMxCell[],
  edgeCells: readonly RawMxCell[],
  edgeChildLabels: ReadonlyMap<string, string>,
): UmlSequenceDiagramPageSpec => {
  const participants: UmlSequenceParticipantSpec[] = [];
  const participantIdSet = new Set<string>();

  for (const cell of vertexCells) {
    const isLifeline =
      mxCellXmlService.readStyleProperty(cell.style, "ximUml") === "lifeline" ||
      cell.style.toLowerCase().includes("shape=umllifeline");
    if (!isLifeline) {
      continue;
    }
    participants.push({
      id: cell.id,
      label: cell.value.length > 0 ? cell.value : cell.id,
      kind: resolveParticipantKind(cell.style),
    });
    participantIdSet.add(cell.id);
  }

  const messages: UmlSequenceMessageSpec[] = [];
  for (const edge of edgeCells) {
    if (!participantIdSet.has(edge.source) || !participantIdSet.has(edge.target)) {
      continue;
    }
    const rawLabel = edge.value.length > 0 ? edge.value : (edgeChildLabels.get(edge.id) ?? "");
    const cleanLabel = rawLabel.replace(SEQ_NUMBER_PREFIX_PATTERN, "").trim();
    messages.push({
      from: edge.source,
      to: edge.target,
      label: cleanLabel.length > 0 ? cleanLabel : "call()",
      kind: resolveMessageKind(edge.style),
    });
  }

  return { diagramKind: "uml-sequence", id: tabId, title: tabName, participants, messages };
};

const extractUseCaseNodes = (
  tabName: string,
  vertexCells: readonly RawMxCell[],
): {
  readonly systemName: string;
  readonly actors: readonly UmlActorSpec[];
  readonly useCases: readonly UmlUseCaseNodeSpec[];
  readonly validNodeIds: ReadonlySet<string>;
} => {
  const actors: UmlActorSpec[] = [];
  const useCases: UmlUseCaseNodeSpec[] = [];
  const validNodeIds = new Set<string>();
  let systemName = tabName;

  for (const cell of vertexCells) {
    const ximUml = mxCellXmlService.readStyleProperty(cell.style, "ximUml");
    const styleLower = cell.style.toLowerCase();
    const cellLabel = cell.value.length > 0 ? cell.value : cell.id;
    if (ximUml === "system-boundary" || styleLower.includes("swimlane")) {
      systemName = cell.value.length > 0 ? cell.value : systemName;
    } else if (ximUml === "actor" || styleLower.includes("shape=umlactor")) {
      const side =
        mxCellXmlService.readStyleProperty(cell.style, "ximSide") === "right" ? "right" : "left";
      actors.push({ id: cell.id, label: cellLabel, side });
      validNodeIds.add(cell.id);
    } else if (ximUml === "use-case" || styleLower.startsWith("ellipse;")) {
      useCases.push({ id: cell.id, label: cellLabel });
      validNodeIds.add(cell.id);
    }
  }

  return { systemName, actors, useCases, validNodeIds };
};

const parseUmlUseCaseTab = (
  tabId: string,
  tabName: string,
  vertexCells: readonly RawMxCell[],
  edgeCells: readonly RawMxCell[],
  edgeChildLabels: ReadonlyMap<string, string>,
): UmlUseCaseDiagramPageSpec => {
  const { systemName, actors, useCases, validNodeIds } = extractUseCaseNodes(tabName, vertexCells);
  const links: UmlUseCaseLinkSpec[] = [];

  for (const edge of edgeCells) {
    if (!validNodeIds.has(edge.source) || !validNodeIds.has(edge.target)) {
      continue;
    }
    const labelText = edge.value.length > 0 ? edge.value : (edgeChildLabels.get(edge.id) ?? "");
    const rel = inferUmlRelationKind(edge.style, labelText);
    const kind: UmlUseCaseLinkKind = rel === "include" || rel === "extend" ? rel : "association";
    links.push({
      from: edge.source,
      to: edge.target,
      kind,
      label: labelText.length > 0 ? labelText : undefined,
    });
  }

  return {
    diagramKind: "uml-use-case",
    id: tabId,
    title: tabName,
    systemName,
    actors,
    useCases,
    links,
  };
};

const inferStateKind = (style: string): UmlStateNodeKind => {
  const explicit = mxCellXmlService.readStyleProperty(style, "ximStateKind");
  if (explicit !== undefined && STATE_KIND_SET.has(explicit)) {
    return UML_STATE_NODE_KINDS.find((item) => item === explicit) ?? "state";
  }
  const lower = style.toLowerCase();
  if (lower.includes("shape=startstate")) {
    return "initial";
  }
  if (lower.includes("shape=endstate")) {
    return "final";
  }
  return lower.startsWith("rhombus;") ? "choice" : "state";
};

const parseUmlStateTab = (
  tabId: string,
  tabName: string,
  vertexCells: readonly RawMxCell[],
  edgeCells: readonly RawMxCell[],
  edgeChildLabels: ReadonlyMap<string, string>,
): UmlStateDiagramPageSpec => {
  const stateIdSet = new Set<string>();
  const states: UmlStateNodeSpec[] = vertexCells.map((cell) => {
    stateIdSet.add(cell.id);
    const kind = inferStateKind(cell.style);
    const lines = splitHtmlLines(cell.rawValue);
    const fallbackLabel = kind === "initial" ? "Start" : kind === "final" ? "End" : cell.id;
    return {
      id: cell.id,
      label: lines[0] ?? fallbackLabel,
      kind,
      description: lines.length > 1 ? lines.slice(1).join(" ") : undefined,
    };
  });

  const transitions: UmlStateTransitionSpec[] = [];
  for (const edge of edgeCells) {
    if (!stateIdSet.has(edge.source) || !stateIdSet.has(edge.target)) {
      continue;
    }
    const labelText = edge.value.length > 0 ? edge.value : (edgeChildLabels.get(edge.id) ?? "");
    transitions.push({
      from: edge.source,
      to: edge.target,
      label: labelText.length > 0 ? labelText : undefined,
    });
  }

  return { diagramKind: "uml-state", id: tabId, title: tabName, states, transitions };
};

const detectUmlTabKind = (
  vertexCells: readonly RawMxCell[],
): "uml-sequence" | "uml-use-case" | "uml-state" | "uml-class" | null => {
  const hasLifeline = vertexCells.some(
    (cell) =>
      mxCellXmlService.readStyleProperty(cell.style, "ximUml") === "lifeline" ||
      cell.style.toLowerCase().includes("shape=umllifeline"),
  );
  if (hasLifeline) {
    return "uml-sequence";
  }
  const hasUseCase = vertexCells.some(
    (cell) =>
      mxCellXmlService.readStyleProperty(cell.style, "ximUml") === "use-case" ||
      mxCellXmlService.readStyleProperty(cell.style, "ximUml") === "actor" ||
      cell.style.toLowerCase().includes("shape=umlactor"),
  );
  if (hasUseCase) {
    return "uml-use-case";
  }
  const hasState = vertexCells.some(
    (cell) =>
      mxCellXmlService.readStyleProperty(cell.style, "ximUml") === "state" ||
      cell.style.toLowerCase().includes("shape=startstate") ||
      cell.style.toLowerCase().includes("shape=endstate"),
  );
  if (hasState) {
    return "uml-state";
  }
  const hasClass = vertexCells.some(isUmlClassVertexCell);
  return hasClass ? "uml-class" : null;
};

class DrawioUmlParserService {
  public detectAndParseUmlDiagramTab(
    tabId: string,
    tabName: string,
    rawCells: readonly RawMxCell[],
  ): UmlDiagramPageSpec | null {
    const edgeCells = rawCells.filter((cell) => cell.isEdge);
    const edgeIds = new Set(edgeCells.map((cell) => cell.id));
    const { edgeChildLabels, edgeLabelCellIds } = mxCellXmlService.extractEdgeLabelCells(
      rawCells,
      edgeIds,
    );
    const vertexCells = rawCells.filter((cell) => cell.isVertex && !edgeLabelCellIds.has(cell.id));
    const detectedKind = detectUmlTabKind(vertexCells);
    if (detectedKind === null) {
      return null;
    }
    if (detectedKind === "uml-sequence") {
      return parseUmlSequenceTab(tabId, tabName, vertexCells, edgeCells, edgeChildLabels);
    }
    if (detectedKind === "uml-use-case") {
      return parseUmlUseCaseTab(tabId, tabName, vertexCells, edgeCells, edgeChildLabels);
    }
    if (detectedKind === "uml-state") {
      return parseUmlStateTab(tabId, tabName, vertexCells, edgeCells, edgeChildLabels);
    }
    return parseUmlClassTab(tabId, tabName, vertexCells, edgeCells, edgeChildLabels);
  }
}

export const drawioUmlParserService = new DrawioUmlParserService();
