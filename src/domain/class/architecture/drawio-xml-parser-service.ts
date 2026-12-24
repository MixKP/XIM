import type {
  ArchitectureDiagramSpec,
  ArchitectureEdgeSpec,
  ArchitectureLayerSpec,
  ArchitectureNodeKind,
  ArchitectureNodeSpec,
} from "../../model/architecture-diagram.js";
import type { RawMxCell, UmlDiagramPageSpec } from "../../model/uml-diagram.js";
import { architecturePaletteService } from "./architecture-palette-service.js";
import { architectureTechService } from "./architecture-tech-service.js";
import { drawioUmlParserService } from "./drawio-uml-parser-service.js";
import { mxCellXmlService } from "./mx-cell-xml-service.js";
import { xmlTextService } from "../foundation/xml-text-service.js";

const SUBTITLE_DIV_PATTERN = /<div\s+data-xim-sub="1"[^>]*>([\s\S]*?)<\/div>/i;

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

const parseCellLabelAndSubtitle = (
  rawXmlAttrValue: string,
): {
  readonly label: string;
  readonly subtitle?: string;
} => {
  const decodedHtml = xmlTextService.unescapeXmlOnce(rawXmlAttrValue);
  const subMatch = SUBTITLE_DIV_PATTERN.exec(decodedHtml);
  if (subMatch === null) {
    return { label: xmlTextService.stripHtmlTagsToText(decodedHtml) };
  }

  const subtitleText = xmlTextService.stripHtmlTagsToText(subMatch[1] ?? "");
  const labelHtml = decodedHtml.replace(SUBTITLE_DIV_PATTERN, "");
  const labelText = xmlTextService.stripHtmlTagsToText(labelHtml);
  return {
    label: labelText,
    subtitle: subtitleText.length > 0 ? subtitleText : undefined,
  };
};

const inferNodeKindFromText = (label: string): ArchitectureNodeKind => {
  const lower = label.toLowerCase();
  for (const matcher of NODE_KIND_TEXT_MATCHERS) {
    if (matcher.pattern.test(lower)) {
      return matcher.kind;
    }
  }
  return "module";
};

const extractSwimlaneLayers = (
  vertexCells: readonly RawMxCell[],
): {
  readonly layers: readonly ArchitectureLayerSpec[];
  readonly layerIds: ReadonlySet<string>;
} => {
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
    if (!isSwimlane) {
      continue;
    }
    layerIds.add(cell.id);
    const label = cell.value.length > 0 ? cell.value : cell.id;
    const explicitKind = architecturePaletteService.parseNodeKind(
      mxCellXmlService.readStyleProperty(cell.style, "ximKind"),
    );
    layers.push({
      id: cell.id,
      label,
      kind: explicitKind ?? inferNodeKindFromText(label),
    });
  }
  return { layers, layerIds };
};

const extractDiagramNodes = (
  vertexCells: readonly RawMxCell[],
  layerIds: ReadonlySet<string>,
): {
  readonly nodes: readonly ArchitectureNodeSpec[];
  readonly validNodeIds: ReadonlySet<string>;
} => {
  const nodes: ArchitectureNodeSpec[] = [];
  const validNodeIds = new Set<string>();
  for (const cell of vertexCells) {
    if (layerIds.has(cell.id)) {
      continue;
    }
    const { label: parsedLabel, subtitle } = parseCellLabelAndSubtitle(cell.rawValue);
    const label = parsedLabel.length > 0 ? parsedLabel : cell.id;
    const layerId = layerIds.has(cell.parent) ? cell.parent : undefined;
    const explicitKind = architecturePaletteService.parseNodeKind(
      mxCellXmlService.readStyleProperty(cell.style, "ximKind"),
    );
    const explicitTech = architectureTechService.normalizeTechSlug(
      mxCellXmlService.readStyleProperty(cell.style, "ximTech"),
    );
    const resolvedTech =
      explicitTech ??
      architectureTechService.inferTechSlugFromText(label) ??
      architectureTechService.inferTechSlugFromText(subtitle ?? "");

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
  return { nodes, validNodeIds };
};

const extractDiagramEdges = (
  rawCells: readonly RawMxCell[],
  validNodeIds: ReadonlySet<string>,
  edgeChildLabels: ReadonlyMap<string, string>,
): readonly ArchitectureEdgeSpec[] => {
  const edges: ArchitectureEdgeSpec[] = [];
  for (const cell of rawCells) {
    if (!cell.isEdge || !validNodeIds.has(cell.source) || !validNodeIds.has(cell.target)) {
      continue;
    }
    const labelText = cell.value.length > 0 ? cell.value : (edgeChildLabels.get(cell.id) ?? "");
    edges.push({
      from: cell.source,
      to: cell.target,
      label: labelText.length > 0 ? labelText : undefined,
    });
  }
  return edges;
};

const parsePrimaryArchitectureCells = (
  title: string,
  rawCells: readonly RawMxCell[],
): ArchitectureDiagramSpec => {
  const edgeIds = new Set(rawCells.filter((cell) => cell.isEdge).map((cell) => cell.id));
  const { edgeChildLabels, edgeLabelCellIds } = mxCellXmlService.extractEdgeLabelCells(
    rawCells,
    edgeIds,
  );
  const vertexCells = rawCells.filter((cell) => cell.isVertex && !edgeLabelCellIds.has(cell.id));
  const { layers, layerIds } = extractSwimlaneLayers(vertexCells);
  const { nodes, validNodeIds } = extractDiagramNodes(vertexCells, layerIds);
  const edges = extractDiagramEdges(rawCells, validNodeIds, edgeChildLabels);
  return { title, layers, nodes, edges };
};

const parseDrawioXml = (rawXml: string): ArchitectureDiagramSpec => {
  if (!rawXml.includes("<mxfile") && !rawXml.includes("<mxGraphModel")) {
    throw new Error("Invalid draw.io XML: expected '<mxfile' or '<mxGraphModel'.");
  }

  const tabs = mxCellXmlService.splitDiagramTabs(rawXml);
  let primarySpec: ArchitectureDiagramSpec | null = null;
  const umlPages: UmlDiagramPageSpec[] = [];

  for (const tab of tabs) {
    const rawCells = mxCellXmlService.parseRawMxCells(tab.innerXml);
    const umlPage = drawioUmlParserService.detectAndParseUmlDiagramTab(tab.id, tab.name, rawCells);
    if (umlPage !== null) {
      umlPages.push(umlPage);
    } else if (primarySpec === null) {
      primarySpec = parsePrimaryArchitectureCells(tab.name, rawCells);
    }
  }

  const baseSpec: ArchitectureDiagramSpec = primarySpec ?? {
    title: tabs[0]?.name ?? "Architecture",
    layers: [],
    nodes: [],
    edges: [],
  };

  if (umlPages.length === 0) {
    return baseSpec;
  }
  return {
    title: baseSpec.title,
    layers: baseSpec.layers,
    nodes: baseSpec.nodes,
    edges: baseSpec.edges,
    umlPages,
  };
};

class DrawioXmlParserService {
  public parseDrawioXml(rawXml: string): ArchitectureDiagramSpec {
    return parseDrawioXml(rawXml);
  }
}

export const drawioXmlParserService = new DrawioXmlParserService();
