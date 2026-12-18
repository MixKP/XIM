import {
  inferTechSlugFromText,
  normalizeTechSlug,
  type ArchitectureNodeKind,
} from "./architecture-tech-icons.js";
import {
  parseNodeKind,
  type ArchitectureDiagramSpec,
  type ArchitectureEdgeSpec,
  type ArchitectureLayerSpec,
  type ArchitectureNodeSpec,
} from "./architecture-types.js";

interface RawMxCell {
  readonly id: string;
  readonly rawValue: string;
  readonly value: string;
  readonly style: string;
  readonly parent: string;
  readonly source: string;
  readonly target: string;
  readonly isVertex: boolean;
  readonly isEdge: boolean;
  readonly isConnectable: boolean;
}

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

const DIAGRAM_TAG_PATTERN = /<diagram\b([^>]*)>/;
const MX_CELL_TAG_PATTERN = /<mxCell\b([^>]*?)(?:\/>|>)/g;
const SUBTITLE_DIV_PATTERN = /<div\s+data-xim-sub="1"[^>]*>([\s\S]*?)<\/div>/i;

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

const NODE_KIND_TEXT_MATCHERS: ReadonlyArray<{
  readonly kind: ArchitectureNodeKind;
  readonly pattern: RegExp;
}> = [
  { kind: "domain", pattern: /\b(?:domain|core|entity|entities|model|aggregate)\b/ },
  { kind: "gateway", pattern: /\b(?:gateway|edge|ingress|load\s+balancer|nginx|proxy|cdn|auth)\b/ },
  { kind: "queue", pattern: /\b(?:queue|event|kafka|rabbitmq|broker|bus|stream|worker|pubsub)\b/ },
  { kind: "cache", pattern: /\b(?:redis|cache|memcached|valkey)\b/ },
  {
    kind: "infra",
    pattern: /\b(?:docker|kubernetes|k8s|container|cluster|infra|infrastructure|runtime)\b/,
  },
  { kind: "frontend", pattern: /\b(?:frontend|web|ui|client|react|vue|angular|svelte|next)\b/ },
  {
    kind: "database",
    pattern: /\b(?:database|db|postgres|postgresql|mysql|mongo|mongodb|storage|sql|s3)\b/,
  },
  { kind: "adapter", pattern: /\b(?:adapter|repository|repo)\b/ },
  { kind: "api", pattern: /\b(?:api|cli|mcp|controller|http|server|route|service|grpc|graphql)\b/ },
  { kind: "external", pattern: /\b(?:external|third-party|vendor|stripe|auth0)\b/ },
];

function unescapeXmlOnce(rawValue: string): string {
  return rawValue
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function stripHtmlTagsToText(htmlValue: string): string {
  const withoutLineBreaks = htmlValue
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:div|p|li|tr)>/gi, " ");

  return unescapeXmlOnce(withoutLineBreaks.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function unescapeXmlAndHtml(rawValue: string): string {
  return stripHtmlTagsToText(unescapeXmlOnce(rawValue));
}

function parseCellLabelAndSubtitle(rawXmlAttrValue: string): {
  readonly label: string;
  readonly subtitle?: string;
} {
  const decodedHtml = unescapeXmlOnce(rawXmlAttrValue);
  const subMatch = SUBTITLE_DIV_PATTERN.exec(decodedHtml);
  if (subMatch === null) {
    return { label: stripHtmlTagsToText(decodedHtml) };
  }

  const subtitleText = stripHtmlTagsToText(subMatch[1] ?? "");
  const labelHtml = decodedHtml.replace(SUBTITLE_DIV_PATTERN, "");
  const labelText = stripHtmlTagsToText(labelHtml);
  return {
    label: labelText,
    subtitle: subtitleText.length > 0 ? subtitleText : undefined,
  };
}

function readXmlAttribute(tagBody: string, attributeName: KnownMxAttribute): string {
  const match = XML_ATTRIBUTE_PATTERNS[attributeName].exec(tagBody);
  return match?.[1] ?? "";
}

function readStyleProperty(style: string, key: string): string | undefined {
  const entries = style.split(";");
  const prefix = `${key}=`;
  for (const entry of entries) {
    if (entry.startsWith(prefix)) {
      const value = entry.slice(prefix.length).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

function inferNodeKindFromText(label: string): ArchitectureNodeKind {
  const lower = label.toLowerCase();
  for (const matcher of NODE_KIND_TEXT_MATCHERS) {
    if (matcher.pattern.test(lower)) {
      return matcher.kind;
    }
  }
  return "module";
}

function parseRawMxCells(rawXml: string): readonly RawMxCell[] {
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
        value: unescapeXmlAndHtml(rawValue),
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
}

export function parseDrawioXml(rawXml: string): ArchitectureDiagramSpec {
  if (!rawXml.includes("<mxfile") && !rawXml.includes("<mxGraphModel")) {
    throw new Error("Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'.");
  }

  const diagramTagMatch = DIAGRAM_TAG_PATTERN.exec(rawXml);
  const titleAttr =
    diagramTagMatch !== null ? readXmlAttribute(diagramTagMatch[1] ?? "", "name") : "";
  const title = titleAttr.length > 0 ? unescapeXmlAndHtml(titleAttr) : "Architecture";

  const rawCells = parseRawMxCells(rawXml);
  const edgeIds = new Set(rawCells.filter((cell) => cell.isEdge).map((cell) => cell.id));

  const edgeChildLabels = new Map<string, string>();
  const edgeLabelCellIds = new Set<string>();
  for (const cell of rawCells) {
    const isEdgeLabelCell =
      edgeIds.has(cell.parent) &&
      (!cell.isConnectable || cell.style.toLowerCase().includes("edgelabel"));
    if (isEdgeLabelCell) {
      edgeLabelCellIds.add(cell.id);
      if (cell.value.length > 0) {
        edgeChildLabels.set(cell.parent, cell.value);
      }
    }
  }

  const vertexCells = rawCells.filter((cell) => cell.isVertex && !edgeLabelCellIds.has(cell.id));
  const parentCounts = new Map<string, number>();
  for (const cell of vertexCells) {
    if (cell.parent.length > 0 && cell.parent !== "0" && cell.parent !== "1") {
      parentCounts.set(cell.parent, (parentCounts.get(cell.parent) ?? 0) + 1);
    }
  }

  const layerIds = new Set<string>();
  const layers: ArchitectureLayerSpec[] = [];
  for (const cell of vertexCells) {
    const styleLower = cell.style.toLowerCase();
    const isSwimlane =
      styleLower.includes("swimlane") ||
      styleLower.includes("container=1") ||
      (parentCounts.get(cell.id) ?? 0) > 0;
    if (isSwimlane) {
      layerIds.add(cell.id);
      const label = cell.value.length > 0 ? cell.value : cell.id;
      const explicitKind = parseNodeKind(readStyleProperty(cell.style, "ximKind"));
      layers.push({
        id: cell.id,
        label,
        kind: explicitKind ?? inferNodeKindFromText(label),
      });
    }
  }

  const nodes: ArchitectureNodeSpec[] = [];
  const validNodeIds = new Set<string>();
  for (const cell of vertexCells) {
    if (layerIds.has(cell.id)) {
      continue;
    }
    const { label: parsedLabel, subtitle } = parseCellLabelAndSubtitle(cell.rawValue);
    const label = parsedLabel.length > 0 ? parsedLabel : cell.id;
    const layerId = layerIds.has(cell.parent) ? cell.parent : undefined;
    const explicitKind = parseNodeKind(readStyleProperty(cell.style, "ximKind"));
    const explicitTech = normalizeTechSlug(readStyleProperty(cell.style, "ximTech"));
    const resolvedTech =
      explicitTech ?? inferTechSlugFromText(label) ?? inferTechSlugFromText(subtitle ?? "");

    nodes.push({
      id: cell.id,
      label,
      layerId,
      kind: explicitKind ?? inferNodeKindFromText(label),
      tech: resolvedTech,
      subtitle,
    });
    validNodeIds.add(cell.id);
  }

  const edges: ArchitectureEdgeSpec[] = [];
  for (const cell of rawCells) {
    if (!cell.isEdge) {
      continue;
    }
    if (!validNodeIds.has(cell.source) || !validNodeIds.has(cell.target)) {
      continue;
    }
    const labelText = cell.value.length > 0 ? cell.value : (edgeChildLabels.get(cell.id) ?? "");
    edges.push({
      from: cell.source,
      to: cell.target,
      label: labelText.length > 0 ? labelText : undefined,
    });
  }

  return { title, layers, nodes, edges };
}
