import type { RawDrawioDiagramTab, RawMxCell } from "../../model/uml-diagram.js";
import { xmlTextService } from "../foundation/xml-text-service.js";

type KnownMxAttribute =
  | "id"
  | "value"
  | "style"
  | "parent"
  | "source"
  | "target"
  | "vertex"
  | "edge"
  | "connectable"
  | "name";

const MX_CELL_TAG_PATTERN = /<mxCell\b([^>]*?)(?:\/>|>)/g;

const XML_ATTRIBUTE_PATTERNS: Readonly<Record<KnownMxAttribute, RegExp>> = {
  id: /\bid="([^"]*)"/,
  value: /\bvalue="([^"]*)"/,
  style: /\bstyle="([^"]*)"/,
  parent: /\bparent="([^"]*)"/,
  source: /\bsource="([^"]*)"/,
  target: /\btarget="([^"]*)"/,
  vertex: /\bvertex="([^"]*)"/,
  edge: /\bedge="([^"]*)"/,
  connectable: /\bconnectable="([^"]*)"/,
  name: /\bname="([^"]*)"/,
};

const readXmlAttribute = (tagBody: string, attributeName: KnownMxAttribute): string => {
  const match = XML_ATTRIBUTE_PATTERNS[attributeName].exec(tagBody);
  return match?.[1] ?? "";
};

const readStyleProperty = (style: string, key: string): string | undefined => {
  const entries = style.split(";");
  const prefix = `${key}=`;
  for (const entry of entries) {
    if (entry.startsWith(prefix)) {
      const value = entry.slice(prefix.length).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
};

const splitDiagramTabs = (rawXml: string): readonly RawDrawioDiagramTab[] => {
  const tabs: RawDrawioDiagramTab[] = [];
  let cursor = 0;

  while (cursor < rawXml.length) {
    const openStart = rawXml.indexOf("<diagram", cursor);
    if (openStart === -1) {
      break;
    }
    const openEnd = rawXml.indexOf(">", openStart);
    if (openEnd === -1) {
      break;
    }
    const closeStart = rawXml.indexOf("</diagram>", openEnd + 1);
    if (closeStart === -1) {
      break;
    }
    const attrs = rawXml.slice(openStart + "<diagram".length, openEnd);
    const idAttr = readXmlAttribute(attrs, "id");
    const nameAttr = readXmlAttribute(attrs, "name");
    const id = idAttr.length > 0 ? idAttr : `tab-${tabs.length + 1}`;
    const name = nameAttr.length > 0 ? xmlTextService.unescapeXmlAndHtml(nameAttr) : "Architecture";
    const innerXml = rawXml.slice(openEnd + 1, closeStart);
    tabs.push({ id, name, innerXml });
    cursor = closeStart + "</diagram>".length;
  }

  if (tabs.length === 0) {
    return [{ id: "xim-architecture", name: "Architecture", innerXml: rawXml }];
  }
  return tabs;
};

const parseRawMxCells = (rawXml: string): readonly RawMxCell[] => {
  const cells: RawMxCell[] = [];
  MX_CELL_TAG_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null = MX_CELL_TAG_PATTERN.exec(rawXml);
  while (match !== null) {
    const attrs = match[1] ?? "";
    const id = readXmlAttribute(attrs, "id");
    if (id.length > 0 && id !== "0" && id !== "1") {
      const rawValue = readXmlAttribute(attrs, "value");
      cells.push({
        id,
        rawValue,
        value: xmlTextService.unescapeXmlAndHtml(rawValue),
        style: readXmlAttribute(attrs, "style"),
        parent: readXmlAttribute(attrs, "parent"),
        source: readXmlAttribute(attrs, "source"),
        target: readXmlAttribute(attrs, "target"),
        isVertex: readXmlAttribute(attrs, "vertex") === "1",
        isEdge: readXmlAttribute(attrs, "edge") === "1",
        isConnectable: readXmlAttribute(attrs, "connectable") !== "0",
      });
    }
    match = MX_CELL_TAG_PATTERN.exec(rawXml);
  }

  return cells;
};

const extractEdgeLabelCells = (
  rawCells: readonly RawMxCell[],
  edgeIds: ReadonlySet<string>,
): {
  readonly edgeChildLabels: ReadonlyMap<string, string>;
  readonly edgeLabelCellIds: ReadonlySet<string>;
} => {
  const edgeChildLabels = new Map<string, string>();
  const edgeLabelCellIds = new Set<string>();
  for (const cell of rawCells) {
    const isEdgeLabelCell =
      edgeIds.has(cell.parent) &&
      (!cell.isConnectable || cell.style.toLowerCase().includes("edgelabel"));
    if (!isEdgeLabelCell) {
      continue;
    }
    edgeLabelCellIds.add(cell.id);
    if (cell.value.length > 0) {
      edgeChildLabels.set(cell.parent, cell.value);
    }
  }
  return { edgeChildLabels, edgeLabelCellIds };
};

class MxCellXmlService {
  public readXmlAttribute(tagBody: string, attributeName: KnownMxAttribute): string {
    return readXmlAttribute(tagBody, attributeName);
  }

  public readStyleProperty(style: string, key: string): string | undefined {
    return readStyleProperty(style, key);
  }

  public splitDiagramTabs(rawXml: string): readonly RawDrawioDiagramTab[] {
    return splitDiagramTabs(rawXml);
  }

  public parseRawMxCells(rawXml: string): readonly RawMxCell[] {
    return parseRawMxCells(rawXml);
  }

  public extractEdgeLabelCells(
    rawCells: readonly RawMxCell[],
    edgeIds: ReadonlySet<string>,
  ): {
    readonly edgeChildLabels: ReadonlyMap<string, string>;
    readonly edgeLabelCellIds: ReadonlySet<string>;
  } {
    return extractEdgeLabelCells(rawCells, edgeIds);
  }
}

export const mxCellXmlService = new MxCellXmlService();
